import crypto from "crypto";
import { GraphQLError } from "graphql";
import { GraphQLContext, requireAuth } from "../../auth/context";
import {
  AuthRole,
  generateOtpCode,
  hashPassword,
  signAccessToken,
  signPublicAccessToken,
  signRefreshToken,
  verifyPassword,
  verifyRefreshToken,
} from "../../auth/jwt";
import { ActivityLogModel, CreditHistoryModel } from "../../models/CatalogMeta";
import { ConfigurationModel } from "../../models/Configuration";
import { RestaurantModel } from "../../models/Restaurant";
import { RiderModel } from "../../models/Rider";
import { IUser, UserModel } from "../../models/User";
import { uploadImageAsset } from "../../services/media.service";
import { sendEmail } from "../../services/notification.service";
import {
  isValidObjectId,
  parsePagination,
  serializeRestaurant,
  toIso,
  escapeRegex,
  toObjectId,
} from "./helpers";

function serializeUser(doc: IUser | Record<string, unknown> | null) {
  if (!doc) return null;
  const raw =
    typeof (doc as IUser).toObject === "function"
      ? (doc as IUser).toObject()
      : (doc as Record<string, unknown>);
  const id = String(raw._id ?? "");
  return {
    ...raw,
    _id: id,
    id,
    passwordHash: undefined,
    otpCode: undefined,
    resetToken: undefined,
    addresses: Array.isArray(raw.addresses)
      ? raw.addresses.map((a: Record<string, unknown>) => ({
          ...a,
          _id: String(a._id ?? ""),
          id: String(a._id ?? ""),
        }))
      : [],
    restaurants: Array.isArray(raw.restaurants)
      ? raw.restaurants.map((r: unknown) =>
          typeof r === "object" && r !== null
            ? serializeRestaurant(r as Record<string, unknown>)
            : r,
        )
      : [],
    lastLogin: toIso(raw.lastLogin),
    createdAt: toIso(raw.createdAt),
    updatedAt: toIso(raw.updatedAt),
  };
}

function buildAuthPayload(user: IUser, isNewUser = false) {
  const role: AuthRole =
    user.userType === "ADMIN"
      ? "admin"
      : user.userType === "STAFF"
        ? "staff"
        : user.userType === "VENDOR"
          ? "vendor"
          : "customer";
  const access = signAccessToken({
    sub: String(user._id),
    role,
    userType: user.userType,
    email: user.email,
    permissions: user.permissions,
    tokenVersion: user.tokenVersion,
  });
  const refresh = signRefreshToken({
    sub: String(user._id),
    role,
    userType: user.userType,
    tokenVersion: user.tokenVersion,
  });

  return {
    userId: String(user._id),
    token: access.token,
    tokenExpiration: access.tokenExpiration,
    refreshToken: refresh.refreshToken,
    refreshTokenExpiration: refresh.refreshTokenExpiration,
    name: user.name,
    phone: user.phone ?? user.phoneNumber ?? "",
    phoneIsVerified: user.phoneIsVerified,
    email: user.email ?? "",
    emailIsVerified: user.emailIsVerified,
    picture: user.picture ?? user.image ?? "",
    addresses: user.addresses.map((a) => ({
      ...a,
      _id: String(a._id),
      id: String(a._id),
    })),
    isNewUser,
    userTypeId: user.userTypeId ?? user.userType,
    isActive: user.isActive,
  };
}

const EGYPT_CITIES = [
  { id: "mansoura", name: "Mansoura (المنصورة)", latitude: 31.0409, longitude: 31.3785 },
  { id: "cairo", name: "Cairo (القاهرة)", latitude: 30.0444, longitude: 31.2357 },
  { id: "giza", name: "Giza (الجيزة)", latitude: 30.0131, longitude: 31.2089 },
  { id: "alexandria", name: "Alexandria (الإسكندرية)", latitude: 31.2001, longitude: 29.9187 },
  { id: "tanta", name: "Tanta (طنطا)", latitude: 30.7865, longitude: 31.0004 },
  { id: "zagazig", name: "Zagazig (الزقازيق)", latitude: 30.5877, longitude: 31.502 },
  { id: "damietta", name: "Damietta (دمياط)", latitude: 31.4175, longitude: 31.8144 },
];

export const authUserResolvers = {
  Query: {
    appleAuthNonce: async () => crypto.randomBytes(16).toString("hex"),

    profile: async (_: unknown, __: unknown, ctx: GraphQLContext) => {
      const auth = requireAuth(ctx);
      const user = await UserModel.findById(auth.sub).populate("restaurants");
      if (!user) {
        throw new GraphQLError("User not found", { extensions: { code: "NOT_FOUND" } });
      }
      return serializeUser(user);
    },

    user: async (_: unknown, args: { id: string }, ctx: GraphQLContext) => {
      requireAuth(ctx, ["admin", "staff", "vendor", "store"]);
      if (!isValidObjectId(args.id)) return null;
      const user = await UserModel.findById(args.id).populate("restaurants");
      return serializeUser(user);
    },

    users: async (_: unknown, __: unknown, ctx: GraphQLContext) => {
      requireAuth(ctx, ["admin", "staff"]);
      const users = await UserModel.find({
        userType: { $in: ["CUSTOMER", "USER", "default"] },
      }).sort({ createdAt: -1 });
      return users.map((u) => serializeUser(u));
    },

    usersPaginated: async (
      _: unknown,
      args: {
        page?: number;
        limit?: number;
        search?: string;
        registrationMethod?: string;
        status?: string;
      },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff"]);
      const { page, limit, skip } = parsePagination(args, 20);
      const filter: Record<string, unknown> = {
        userType: { $in: ["CUSTOMER", "USER", "default"] },
      };
      if (args.status) filter.status = args.status;
      if (args.registrationMethod === "apple") filter.appleId = { $exists: true, $ne: "" };
      if (args.registrationMethod === "google") filter.googleId = { $exists: true, $ne: "" };
      if (args.search) {
        const rx = new RegExp(escapeRegex(args.search), "i");
        filter.$or = [{ name: rx }, { email: rx }, { phone: rx }];
      }
      const [rows, totalCount] = await Promise.all([
        UserModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
        UserModel.countDocuments(filter),
      ]);
      return {
        data: rows.map((u) => serializeUser(u)),
        totalCount,
        currentPage: page,
        totalPages: Math.max(1, Math.ceil(totalCount / limit)),
      };
    },

    vendors: async (_: unknown, __: unknown, ctx: GraphQLContext) => {
      requireAuth(ctx, ["admin", "staff"]);
      const rows = await UserModel.find({ userType: "VENDOR" })
        .populate("restaurants")
        .sort({ createdAt: -1 });
      return rows.map((u) => serializeUser(u));
    },

    vendorCount: async (_: unknown, __: unknown, ctx: GraphQLContext) => {
      requireAuth(ctx, ["admin", "staff"]);
      return UserModel.countDocuments({ userType: "VENDOR" });
    },

    getVendor: async (_: unknown, args: { id: string }, ctx: GraphQLContext) => {
      requireAuth(ctx, ["admin", "staff", "vendor"]);
      if (!isValidObjectId(args.id)) return null;
      const vendor = await UserModel.findById(args.id).populate("restaurants");
      return serializeUser(vendor);
    },

    staffs: async (_: unknown, __: unknown, ctx: GraphQLContext) => {
      requireAuth(ctx, ["admin", "staff"]);
      const rows = await UserModel.find({ userType: { $in: ["STAFF", "ADMIN"] } }).sort({
        createdAt: -1,
      });
      return rows.map((u) => serializeUser(u));
    },

    staffsPaginated: async (
      _: unknown,
      args: { page?: number; limit?: number; search?: string; isActive?: boolean },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff"]);
      const { page, limit, skip } = parsePagination(args, 20);
      const filter: Record<string, unknown> = { userType: { $in: ["STAFF", "ADMIN"] } };
      if (typeof args.isActive === "boolean") filter.isActive = args.isActive;
      if (args.search) {
        const rx = new RegExp(args.search, "i");
        filter.$or = [{ name: rx }, { email: rx }, { phone: rx }];
      }
      const [rows, totalCount] = await Promise.all([
        UserModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
        UserModel.countDocuments(filter),
      ]);
      return {
        data: rows.map((u) => serializeUser(u)),
        totalCount,
        currentPage: page,
        totalPages: Math.max(1, Math.ceil(totalCount / limit)),
      };
    },

    ownerSession: async (_: unknown, __: unknown, ctx: GraphQLContext) => {
      const auth = requireAuth(ctx, ["admin", "staff", "vendor"]);
      const user = await UserModel.findById(auth.sub).populate("restaurants");
      if (!user)
        throw new GraphQLError("Owner not found", { extensions: { code: "UNAUTHENTICATED" } });
      const payload = buildAuthPayload(user);
      return {
        userId: String(user._id),
        email: user.email,
        name: user.name,
        image: user.image ?? user.picture ?? "",
        isActive: user.isActive,
        userType: user.userType,
        userTypeId: user.userTypeId ?? user.userType,
        permissions: user.permissions,
        token: payload.token,
        tokenExpiration: payload.tokenExpiration,
        refreshToken: payload.refreshToken,
        refreshTokenExpiration: payload.refreshTokenExpiration,
        restaurants: (user.restaurants ?? []).map((r) =>
          typeof r === "object" && r !== null
            ? serializeRestaurant(r as unknown as Record<string, unknown>)
            : r,
        ),
      };
    },

    hasOwnerPermission: async (_: unknown, args: { permission: string }, ctx: GraphQLContext) => {
      const auth = requireAuth(ctx, ["admin", "staff", "vendor"]);
      if (auth.role === "admin") return true;
      const user = await UserModel.findById(auth.sub);
      if (!user) return false;
      return (
        user.userType === "ADMIN" ||
        user.permissions.includes(args.permission) ||
        user.permissions.includes("*")
      );
    },

    getAllUsersDropDownSearch: async (
      _: unknown,
      args: { searchTerm?: string },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff"]);
      const filter: Record<string, unknown> = {};
      if (args.searchTerm) {
        const rx = new RegExp(args.searchTerm, "i");
        filter.$or = [{ name: rx }, { email: rx }, { phone: rx }];
      }
      const rows = await UserModel.find(filter).limit(30);
      return rows.map((u) => serializeUser(u));
    },

    getAllUserCredits: async (_: unknown, __: unknown, ctx: GraphQLContext) => {
      const auth = requireAuth(ctx);
      const user = await UserModel.findById(auth.sub);
      return { credits: user?.credits ?? 0 };
    },

    getUserCreditsHistory: async (_: unknown, __: unknown, ctx: GraphQLContext) => {
      const auth = requireAuth(ctx);
      const records = await CreditHistoryModel.find({ userId: auth.sub })
        .populate("userId")
        .sort({ createdAt: -1 });
      return records.map((r) => ({
        ...r.toObject(),
        _id: String(r._id),
        userId: serializeUser(r.userId as unknown as Record<string, unknown>),
        createdAt: toIso(r.createdAt),
        updatedAt: toIso(r.updatedAt),
      }));
    },

    getAllCreditsRecords: async (
      _: unknown,
      args: { searchTerm?: string },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff"]);
      const filter: Record<string, unknown> = {};
      if (args.searchTerm) {
        filter.orderId = new RegExp(args.searchTerm, "i");
      }
      const records = await CreditHistoryModel.find(filter)
        .populate("userId")
        .sort({ createdAt: -1 })
        .limit(100);
      return records.map((r) => ({
        ...r.toObject(),
        _id: String(r._id),
        userId: serializeUser(r.userId as unknown as Record<string, unknown>),
        createdAt: toIso(r.createdAt),
        updatedAt: toIso(r.updatedAt),
      }));
    },

    getMyReferralCode: async (_: unknown, __: unknown, ctx: GraphQLContext) => {
      const auth = requireAuth(ctx);
      const user = await UserModel.findById(auth.sub);
      return user?.referralCode ?? "TAYYAR-EG";
    },

    getMyFreeDeliveries: async (_: unknown, __: unknown, ctx: GraphQLContext) => {
      const auth = requireAuth(ctx);
      const user = await UserModel.findById(auth.sub);
      return user?.freeDeliveries ?? 0;
    },

    getCountries: async () => [{ _id: "EG", name: "Egypt (مصر)", flag: "🇪🇬" }],

    getCitiesByCountry: async (_: unknown, args: { id?: string }) => ({
      id: args.id ?? "EG",
      name: "Egypt (مصر)",
      cities: EGYPT_CITIES,
    }),
  },

  Mutation: {
    metricsGeneral: async (_: unknown, __: unknown, ctx: GraphQLContext) => {
      const nonce =
        (ctx as unknown as { nonce?: string } | undefined)?.nonce ??
        crypto.randomBytes(12).toString("hex");
      const { token, expiresAtIso } = signPublicAccessToken(nonce, ctx?.platform || "");
      return {
        excellence: nonce,
        topgun: "tayyar-platform",
        experience: token,
        skydiver: "verified",
        rider: "active",
        haha: "egp",
        hehe: expiresAtIso,
        huhu: "mansoura",
        yoyo: "ready",
        turu: "v1",
      };
    },

    login: async (
      _: unknown,
      args: {
        type: string;
        email?: string;
        password?: string;
        appleId?: string;
        name?: string;
        notificationToken?: string;
        isActive?: boolean;
      },
    ) => {
      const type = (args.type || "default").toLowerCase();
      let user: IUser | null = null;
      let isNewUser = false;

      if (type === "apple" && args.appleId) {
        user = await UserModel.findOne({ appleId: args.appleId });
        if (!user && args.email)
          user = await UserModel.findOne({ email: args.email.toLowerCase() });
        if (!user) {
          user = await UserModel.create({
            name: args.name || "Tayyar Customer",
            email: args.email?.toLowerCase(),
            appleId: args.appleId,
            userType: { $in: ["CUSTOMER", "USER", "default"] },
            userTypeId: "USER",
            emailIsVerified: true,
            isActive: true,
          });
          isNewUser = true;
        }
      } else if (type === "google" && args.email) {
        user = await UserModel.findOne({ email: args.email.toLowerCase() });
        if (!user) {
          user = await UserModel.create({
            name: args.name || args.email.split("@")[0],
            email: args.email.toLowerCase(),
            userType: { $in: ["CUSTOMER", "USER", "default"] },
            userTypeId: "USER",
            emailIsVerified: true,
            isActive: true,
          });
          isNewUser = true;
        }
      } else {
        if (!args.email) {
          throw new GraphQLError("Email is required", { extensions: { code: "BAD_USER_INPUT" } });
        }
        user = await UserModel.findOne({ email: args.email.toLowerCase() });
        if (!user) {
          throw new GraphQLError("Invalid email or password", {
            extensions: { code: "UNAUTHENTICATED" },
          });
        }
        if (args.password) {
          const valid = await verifyPassword(args.password, user.passwordHash ?? "");
          if (!valid) {
            throw new GraphQLError("Invalid email or password", {
              extensions: { code: "UNAUTHENTICATED" },
            });
          }
        }
      }

      if (!user.isActive) {
        throw new GraphQLError("Account is deactivated", { extensions: { code: "FORBIDDEN" } });
      }
      if (args.notificationToken) user.notificationToken = args.notificationToken;
      user.lastLogin = new Date();
      await user.save();

      return buildAuthPayload(user, isNewUser);
    },

    createUser: async (
      _: unknown,
      args: {
        userInput?: {
          phone?: string;
          email?: string;
          password?: string;
          name?: string;
          notificationToken?: string;
          appleId?: string;
          emailIsVerified?: boolean;
        };
        phone?: string;
        email?: string;
        password?: string;
        name?: string;
        notificationToken?: string;
        appleId?: string;
        emailIsVerified?: boolean;
      },
    ) => {
      const input = args.userInput ?? args;
      const email = input.email?.toLowerCase().trim();
      const phone = input.phone?.trim();
      if (email) {
        const exists = await UserModel.findOne({ email });
        if (exists) {
          throw new GraphQLError("Email already registered", {
            extensions: { code: "BAD_USER_INPUT" },
          });
        }
      }
      if (phone) {
        const exists = await UserModel.findOne({ phone });
        if (exists) {
          throw new GraphQLError("Phone number already registered", {
            extensions: { code: "BAD_USER_INPUT" },
          });
        }
      }
      const passwordHash = input.password ? await hashPassword(input.password) : undefined;
      const user = await UserModel.create({
        name: input.name || "عميل طيّار",
        email,
        phone,
        passwordHash,
        appleId: input.appleId,
        notificationToken: input.notificationToken,
        emailIsVerified: Boolean(input.emailIsVerified),
        phoneIsVerified: false,
        userType: { $in: ["CUSTOMER", "USER", "default"] },
        userTypeId: "USER",
        isActive: true,
        freeDeliveries: 1,
      });
      return buildAuthPayload(user, true);
    },

    ownerLogin: async (_: unknown, args: { email: string; password: string }) => {
      const user = await UserModel.findOne({
        email: args.email.toLowerCase().trim(),
        userType: { $in: ["ADMIN", "STAFF", "VENDOR"] },
      }).populate("restaurants");

      if (!user || !(await verifyPassword(args.password, user.passwordHash ?? ""))) {
        throw new GraphQLError("Invalid owner credentials", {
          extensions: { code: "UNAUTHENTICATED" },
        });
      }
      if (!user.isActive) {
        throw new GraphQLError("Account disabled", { extensions: { code: "FORBIDDEN" } });
      }
      user.lastLogin = new Date();
      await user.save();

      const auth = buildAuthPayload(user);
      return {
        userId: String(user._id),
        email: user.email,
        name: user.name,
        image: user.image ?? user.picture ?? "",
        isActive: user.isActive,
        userType: user.userType,
        userTypeId: user.userTypeId ?? user.userType,
        permissions: user.permissions,
        token: auth.token,
        tokenExpiration: auth.tokenExpiration,
        refreshToken: auth.refreshToken,
        refreshTokenExpiration: auth.refreshTokenExpiration,
        restaurants: (user.restaurants ?? []).map((r) =>
          typeof r === "object" && r !== null
            ? serializeRestaurant(r as unknown as Record<string, unknown>)
            : r,
        ),
      };
    },

    ownerLogout: async (_: unknown, __: unknown, ctx: GraphQLContext) => {
      if (ctx.user?.sub && isValidObjectId(ctx.user.sub)) {
        await UserModel.findByIdAndUpdate(ctx.user.sub, { $inc: { tokenVersion: 1 } });
      }
      return true;
    },

    refreshToken: async (_: unknown, args: { refreshToken: string; userType: string }) => {
      try {
        const decoded = verifyRefreshToken(args.refreshToken);
        const user = await UserModel.findById(decoded.sub);
        if (!user || !user.isActive) {
          throw new GraphQLError("Session invalid", { extensions: { code: "UNAUTHENTICATED" } });
        }
        return buildAuthPayload(user);
      } catch {
        throw new GraphQLError("Invalid or expired refresh token", {
          extensions: { code: "TOKEN_EXPIRED" },
        });
      }
    },

    riderLogin: async (
      _: unknown,
      args: { username?: string; password?: string; notificationToken?: string; timeZone: string },
    ) => {
      const rider = await RiderModel.findOne({ username: args.username?.trim() });
      if (!rider || !(await verifyPassword(args.password ?? "", rider.passwordHash))) {
        throw new GraphQLError("Invalid rider credentials", {
          extensions: { code: "UNAUTHENTICATED" },
        });
      }
      if (!rider.isActive) {
        throw new GraphQLError("Rider account deactivated", { extensions: { code: "FORBIDDEN" } });
      }
      if (args.notificationToken) rider.notificationToken = args.notificationToken;
      if (args.timeZone) rider.timeZone = args.timeZone;
      await rider.save();

      const { token } = signAccessToken({
        sub: String(rider._id),
        role: "rider",
        userType: "RIDER",
        email: rider.email,
      });
      return { userId: String(rider._id), token };
    },

    restaurantLogin: async (
      _: unknown,
      args: { username: string; password: string; notificationToken?: string },
    ) => {
      const store = await RestaurantModel.findOne({ username: args.username.trim() });
      if (!store || !(await verifyPassword(args.password, store.passwordHash ?? ""))) {
        throw new GraphQLError("Invalid store credentials", {
          extensions: { code: "UNAUTHENTICATED" },
        });
      }
      if (args.notificationToken) store.notificationToken = args.notificationToken;
      await store.save();

      const { token } = signAccessToken({
        sub: String(store._id),
        role: "store",
        userType: "STORE",
        restaurantId: String(store._id),
      });
      return { restaurantId: String(store._id), token };
    },

    emailExist: async (_: unknown, args: { email: string }) => {
      const user = await UserModel.findOne({ email: args.email.toLowerCase().trim() });
      return serializeUser(user);
    },

    phoneExist: async (_: unknown, args: { phone: string }) => {
      const user = await UserModel.findOne({ phone: args.phone.trim() });
      return serializeUser(user);
    },

    sendOtpToEmail: async (_: unknown, args: { email: string }) => {
      const config = await ConfigurationModel.findOne();
      const otp = config?.testOtp || generateOtpCode(6);
      await UserModel.findOneAndUpdate(
        { email: args.email.toLowerCase().trim() },
        { otpCode: otp, otpExpiresAt: new Date(Date.now() + 10 * 60_000) },
      );
      await sendEmail(
        args.email,
        "Tayyar Verification Code",
        `<p>Your Tayyar OTP code is: <b>${otp}</b></p>`,
      );
      return { result: true };
    },

    sendOtpToPhoneNumber: async (_: unknown, args: { phone: string }) => {
      const config = await ConfigurationModel.findOne();
      const otp = config?.testOtp || generateOtpCode(6);
      await UserModel.findOneAndUpdate(
        { phone: args.phone.trim() },
        { otpCode: otp, otpExpiresAt: new Date(Date.now() + 10 * 60_000) },
      );
      return { result: true };
    },

    verifyOtp: async (_: unknown, args: { otp: string; email?: string; phone?: string }) => {
      const config = await ConfigurationModel.findOne();
      if (config?.testOtp && args.otp === config.testOtp) {
        if (args.email) {
          await UserModel.findOneAndUpdate(
            { email: args.email.toLowerCase() },
            { emailIsVerified: true },
          );
        }
        if (args.phone) {
          await UserModel.findOneAndUpdate({ phone: args.phone }, { phoneIsVerified: true });
        }
        return { result: true };
      }
      const query = args.email ? { email: args.email.toLowerCase() } : { phone: args.phone };
      const user = await UserModel.findOne(query);
      if (
        !user ||
        user.otpCode !== args.otp ||
        !user.otpExpiresAt ||
        user.otpExpiresAt < new Date()
      ) {
        return { result: false };
      }
      if (args.email) user.emailIsVerified = true;
      if (args.phone) user.phoneIsVerified = true;
      user.otpCode = undefined;
      await user.save();
      return { result: true };
    },

    forgotPassword: async (_: unknown, args: { email: string; otp?: string }) => {
      const config = await ConfigurationModel.findOne();
      const otp = args.otp || config?.testOtp || generateOtpCode(6);
      const user = await UserModel.findOneAndUpdate(
        { email: args.email.toLowerCase().trim() },
        { otpCode: otp, otpExpiresAt: new Date(Date.now() + 15 * 60_000) },
      );
      if (!user) return { result: false };
      await sendEmail(
        args.email,
        "Reset Your Tayyar Password",
        `<p>Your password reset code: <b>${otp}</b></p>`,
      );
      return { result: true };
    },

    resetPassword: async (
      _: unknown,
      args: { password: string; email: string; otp?: string; token?: string },
    ) => {
      const user = await UserModel.findOne({ email: args.email.toLowerCase().trim() });
      if (!user) return { result: false };
      const config = await ConfigurationModel.findOne();
      const validTestOtp = config?.testOtp && args.otp === config.testOtp;
      if (args.otp && !validTestOtp && user.otpCode !== args.otp) {
        return { result: false };
      }
      user.passwordHash = await hashPassword(args.password);
      user.otpCode = undefined;
      await user.save();
      return { result: true };
    },

    changePassword: async (
      _: unknown,
      args: { oldPassword: string; newPassword: string },
      ctx: GraphQLContext,
    ) => {
      const auth = requireAuth(ctx);
      const user = await UserModel.findById(auth.sub);
      if (!user) return false;
      const ok = await verifyPassword(args.oldPassword, user.passwordHash ?? "");
      if (!ok)
        throw new GraphQLError("Incorrect current password", {
          extensions: { code: "BAD_USER_INPUT" },
        });
      user.passwordHash = await hashPassword(args.newPassword);
      await user.save();
      return true;
    },

    updateUser: async (
      _: unknown,
      args: {
        updateUserInput?: {
          name?: string;
          phone?: string;
          phoneIsVerified?: boolean;
          emailIsVerified?: boolean;
        };
        name?: string;
        phone?: string;
        phoneIsVerified?: boolean;
        emailIsVerified?: boolean;
      },
      ctx: GraphQLContext,
    ) => {
      const auth = requireAuth(ctx);
      const input = args.updateUserInput ?? args;
      const update: Record<string, unknown> = {};
      if (input.name !== undefined) update.name = input.name;
      if (input.phone !== undefined) update.phone = input.phone;
      if (input.phoneIsVerified !== undefined) update.phoneIsVerified = input.phoneIsVerified;
      if (input.emailIsVerified !== undefined) update.emailIsVerified = input.emailIsVerified;
      const user = await UserModel.findByIdAndUpdate(auth.sub, update, { new: true });
      return serializeUser(user);
    },

    Deactivate: async (
      _: unknown,
      args: { isActive: boolean; email: string },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx);
      const user = await UserModel.findOneAndUpdate(
        { email: args.email.toLowerCase().trim() },
        { isActive: args.isActive, status: args.isActive ? "ACTIVE" : "INACTIVE" },
        { new: true },
      );
      return serializeUser(user);
    },

    deleteUser: async (_: unknown, args: { id: string }, ctx: GraphQLContext) => {
      requireAuth(ctx, ["admin", "staff"]);
      const user = await UserModel.findByIdAndDelete(args.id);
      return serializeUser(user);
    },

    resetUserSession: async (_: unknown, args: { userId: string }, ctx: GraphQLContext) => {
      requireAuth(ctx, ["admin", "staff"]);
      const user = await UserModel.findByIdAndUpdate(
        args.userId,
        { $inc: { tokenVersion: 1 } },
        { new: true },
      );
      return serializeUser(user);
    },

    updateUserNotes: async (
      _: unknown,
      args: { id: string; notes: string },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff"]);
      const user = await UserModel.findByIdAndUpdate(args.id, { notes: args.notes }, { new: true });
      return serializeUser(user);
    },

    updateUserStatus: async (
      _: unknown,
      args: { id: string; status: string },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff"]);
      const user = await UserModel.findByIdAndUpdate(
        args.id,
        { status: args.status, isActive: args.status !== "BLOCKED" && args.status !== "INACTIVE" },
        { new: true },
      );
      return serializeUser(user);
    },

    createAddress: async (
      _: unknown,
      args: {
        addressInput: {
          label?: string;
          deliveryAddress: string;
          details?: string;
          latitude?: string;
          longitude?: string;
          location?: { latitude?: number; longitude?: number; coordinates?: number[] };
          selected?: boolean;
        };
      },
      ctx: GraphQLContext,
    ) => {
      const auth = requireAuth(ctx);
      const user = await UserModel.findById(auth.sub);
      if (!user) throw new GraphQLError("User not found");
      const a = args.addressInput;
      const coords: [number, number] =
        a.location?.coordinates?.length === 2
          ? [Number(a.location.coordinates[0]), Number(a.location.coordinates[1])]
          : [
              Number(a.longitude ?? a.location?.longitude ?? 31.3785),
              Number(a.latitude ?? a.location?.latitude ?? 31.0409),
            ];
      user.addresses.forEach((addr) => {
        addr.selected = false;
      });
      user.addresses.push({
        _id: toObjectId(new Date().getTime().toString(16).padStart(24, "0").slice(0, 24)),
        label: a.label || "Home",
        deliveryAddress: a.deliveryAddress,
        details: a.details || "",
        location: { type: "Point", coordinates: coords },
        selected: true,
      });
      await user.save();
      return serializeUser(user);
    },

    editAddress: async (
      _: unknown,
      args: {
        addressInput: {
          _id?: string;
          label?: string;
          deliveryAddress: string;
          details?: string;
          latitude?: string;
          longitude?: string;
          location?: { latitude?: number; longitude?: number; coordinates?: number[] };
          selected?: boolean;
        };
      },
      ctx: GraphQLContext,
    ) => {
      const auth = requireAuth(ctx);
      const user = await UserModel.findById(auth.sub);
      if (!user) throw new GraphQLError("User not found");
      const a = args.addressInput;
      const target = user.addresses.find((x) => String(x._id) === String(a._id));
      if (target) {
        if (a.label !== undefined) target.label = a.label;
        target.deliveryAddress = a.deliveryAddress;
        if (a.details !== undefined) target.details = a.details;
        const coords: [number, number] | null =
          a.location?.coordinates?.length === 2
            ? [Number(a.location.coordinates[0]), Number(a.location.coordinates[1])]
            : a.latitude || a.longitude || a.location?.latitude
              ? [
                  Number(a.longitude ?? a.location?.longitude ?? 31.3785),
                  Number(a.latitude ?? a.location?.latitude ?? 31.0409),
                ]
              : null;
        if (coords) target.location = { type: "Point", coordinates: coords };
        if (a.selected) {
          user.addresses.forEach((x) => {
            x.selected = String(x._id) === String(target._id);
          });
        }
        await user.save();
      }
      return serializeUser(user);
    },

    deleteAddress: async (_: unknown, args: { id: string }, ctx: GraphQLContext) => {
      const auth = requireAuth(ctx);
      const user = await UserModel.findById(auth.sub);
      if (!user) throw new GraphQLError("User not found");
      user.addresses = user.addresses.filter((x) => String(x._id) !== String(args.id));
      if (user.addresses.length > 0 && !user.addresses.some((x) => x.selected)) {
        user.addresses[0].selected = true;
      }
      await user.save();
      return serializeUser(user);
    },

    deleteBulkAddresses: async (_: unknown, args: { ids: string[] }, ctx: GraphQLContext) => {
      const auth = requireAuth(ctx);
      const user = await UserModel.findById(auth.sub);
      if (!user) throw new GraphQLError("User not found");
      const idSet = new Set(args.ids.map(String));
      user.addresses = user.addresses.filter((x) => !idSet.has(String(x._id)));
      await user.save();
      return serializeUser(user);
    },

    selectAddress: async (_: unknown, args: { id: string }, ctx: GraphQLContext) => {
      const auth = requireAuth(ctx);
      const user = await UserModel.findById(auth.sub);
      if (!user) throw new GraphQLError("User not found");
      user.addresses.forEach((x) => {
        x.selected = String(x._id) === String(args.id);
      });
      await user.save();
      return serializeUser(user);
    },

    addFavourite: async (_: unknown, args: { id: string }, ctx: GraphQLContext) => {
      const auth = requireAuth(ctx);
      const user = await UserModel.findById(auth.sub);
      if (!user) throw new GraphQLError("User not found");
      const exists = user.favourite.includes(args.id);
      user.favourite = exists
        ? user.favourite.filter((x) => x !== args.id)
        : [...user.favourite, args.id];
      await user.save();
      return serializeUser(user);
    },

    pushToken: async (_: unknown, args: { token?: string }, ctx: GraphQLContext) => {
      const auth = requireAuth(ctx);
      const user = await UserModel.findByIdAndUpdate(
        auth.sub,
        { notificationToken: args.token ?? "" },
        { new: true },
      );
      return serializeUser(user);
    },

    saveNotificationTokenWeb: async (_: unknown, args: { token: string }, ctx: GraphQLContext) => {
      const auth = requireAuth(ctx);
      await UserModel.findByIdAndUpdate(auth.sub, {
        $addToSet: { webNotificationTokens: args.token },
      });
      return { success: true, message: "Web notification token saved" };
    },

    updateNotificationStatus: async (
      _: unknown,
      args: { offerNotification: boolean; orderNotification: boolean },
      ctx: GraphQLContext,
    ) => {
      const auth = requireAuth(ctx);
      const user = await UserModel.findByIdAndUpdate(
        auth.sub,
        {
          isOfferNotification: args.offerNotification,
          isOrderNotification: args.orderNotification,
        },
        { new: true },
      );
      return serializeUser(user);
    },

    createVendor: async (
      _: unknown,
      args: {
        vendorInput?: {
          name?: string;
          firstName?: string;
          lastName?: string;
          email?: string;
          password?: string;
          phoneNumber?: string;
          image?: string;
        };
      },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff"]);
      const v = args.vendorInput ?? {};
      const email = v.email?.toLowerCase().trim();
      const fullName = v.name || [v.firstName, v.lastName].filter(Boolean).join(" ") || "Vendor";
      const passwordHash = v.password
        ? await hashPassword(v.password)
        : await hashPassword("123456");
      const vendor = await UserModel.create({
        name: fullName,
        firstName: v.firstName,
        lastName: v.lastName,
        email,
        phone: v.phoneNumber,
        phoneNumber: v.phoneNumber,
        image: v.image,
        passwordHash,
        userType: "VENDOR",
        userTypeId: "VENDOR",
        emailIsVerified: true,
        isActive: true,
      });
      return serializeUser(vendor);
    },

    editVendor: async (
      _: unknown,
      args: {
        vendorInput?: {
          _id?: string;
          name?: string;
          firstName?: string;
          lastName?: string;
          email?: string;
          password?: string;
          phoneNumber?: string;
          image?: string;
        };
      },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff", "vendor"]);
      const v = args.vendorInput ?? {};
      if (!v._id || !isValidObjectId(v._id)) throw new GraphQLError("Vendor ID required");
      const update: Record<string, unknown> = {
        ...(v.name ? { name: v.name } : {}),
        ...(v.firstName !== undefined ? { firstName: v.firstName } : {}),
        ...(v.lastName !== undefined ? { lastName: v.lastName } : {}),
        ...(v.email ? { email: v.email.toLowerCase() } : {}),
        ...(v.phoneNumber !== undefined
          ? { phoneNumber: v.phoneNumber, phone: v.phoneNumber }
          : {}),
        ...(v.image !== undefined ? { image: v.image } : {}),
      };
      if (v.password) update.passwordHash = await hashPassword(v.password);
      const updated = await UserModel.findByIdAndUpdate(v._id, update, { new: true }).populate(
        "restaurants",
      );
      return serializeUser(updated);
    },

    deleteVendor: async (_: unknown, args: { id: string }, ctx: GraphQLContext) => {
      requireAuth(ctx, ["admin", "staff"]);
      await UserModel.findByIdAndDelete(args.id);
      return true;
    },

    createStaff: async (
      _: unknown,
      args: {
        staffInput: {
          name?: string;
          email?: string;
          password?: string;
          phone?: string;
          isActive?: boolean;
          permissions?: string[];
          userType?: string;
        };
      },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff"]);
      const s = args.staffInput;
      const passwordHash = await hashPassword(s.password || "123456");
      const staff = await UserModel.create({
        name: s.name || "Staff",
        email: s.email?.toLowerCase().trim(),
        phone: s.phone,
        passwordHash,
        isActive: s.isActive ?? true,
        permissions: s.permissions ?? [],
        userType: s.userType || "STAFF",
        userTypeId: s.userType || "STAFF",
        emailIsVerified: true,
      });
      return serializeUser(staff);
    },

    editStaff: async (
      _: unknown,
      args: {
        staffInput: {
          _id?: string;
          name?: string;
          email?: string;
          password?: string;
          phone?: string;
          isActive?: boolean;
          permissions?: string[];
          userType?: string;
        };
      },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff"]);
      const s = args.staffInput;
      if (!s._id || !isValidObjectId(s._id)) throw new GraphQLError("Staff ID required");
      const update: Record<string, unknown> = {
        ...(s.name !== undefined ? { name: s.name } : {}),
        ...(s.email !== undefined ? { email: s.email.toLowerCase() } : {}),
        ...(s.phone !== undefined ? { phone: s.phone } : {}),
        ...(s.isActive !== undefined ? { isActive: s.isActive } : {}),
        ...(s.permissions !== undefined ? { permissions: s.permissions } : {}),
        ...(s.userType !== undefined ? { userType: s.userType, userTypeId: s.userType } : {}),
      };
      if (s.password) update.passwordHash = await hashPassword(s.password);
      const updated = await UserModel.findByIdAndUpdate(s._id, update, { new: true });
      return serializeUser(updated);
    },

    deleteStaff: async (_: unknown, args: { id: string }, ctx: GraphQLContext) => {
      requireAuth(ctx, ["admin", "staff"]);
      const removed = await UserModel.findByIdAndDelete(args.id);
      return serializeUser(removed);
    },

    uploadToken: async (_: unknown, args: { id: string; pushToken: string }) => {
      if (isValidObjectId(args.id)) {
        const user = await UserModel.findByIdAndUpdate(
          args.id,
          { notificationToken: args.pushToken },
          { new: true },
        );
        if (user) return serializeUser(user);
      }
      return null;
    },

    giveUserCredits: async (
      _: unknown,
      args: { userId: string; amount: number; orderId: string; recordType: string },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff"]);
      const delta = args.recordType === "DEBIT" ? -Math.abs(args.amount) : Math.abs(args.amount);
      await UserModel.findByIdAndUpdate(args.userId, { $inc: { credits: delta } });
      const rec = await CreditHistoryModel.create({
        userId: toObjectId(args.userId),
        amount: args.amount,
        orderId: args.orderId,
        recordType: args.recordType,
      });
      await rec.populate("userId");
      return {
        ...rec.toObject(),
        _id: String(rec._id),
        userId: serializeUser(rec.userId as unknown as Record<string, unknown>),
        createdAt: toIso(rec.createdAt),
        updatedAt: toIso(rec.updatedAt),
      };
    },

    editUserCreditsHistory: async (
      _: unknown,
      args: { id: string; amount: number },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff"]);
      const rec = await CreditHistoryModel.findByIdAndUpdate(
        args.id,
        { amount: args.amount },
        { new: true },
      ).populate("userId");
      if (!rec) return null;
      return {
        ...rec.toObject(),
        _id: String(rec._id),
        userId: serializeUser(rec.userId as unknown as Record<string, unknown>),
        createdAt: toIso(rec.createdAt),
        updatedAt: toIso(rec.updatedAt),
      };
    },

    checkReferralCodeExists: async (_: unknown, args: { referralCode: string }) => {
      const exists = await UserModel.exists({ referralCode: args.referralCode.trim() });
      return Boolean(exists);
    },

    createActivity: async (
      _: unknown,
      args: { groupId: string; module: string; screenPath: string; type: string; details: string },
      ctx: GraphQLContext,
    ) => {
      await ActivityLogModel.create({
        userId:
          ctx.user?.sub && isValidObjectId(ctx.user.sub) ? toObjectId(ctx.user.sub) : undefined,
        ...args,
      });
      return true;
    },

    uploadImageToS3: async (_: unknown, args: { image: string }) => {
      const imageUrl = await uploadImageAsset(args.image);
      return { imageUrl };
    },
  },
};
