import { Types } from "mongoose";
import { hashPassword } from "../auth/jwt";
import { connectDatabase, disconnectDatabase } from "../db/connection";
import {
  AppVersionModel,
  BannerModel,
  CuisineModel,
  ShopTypeModel,
  SubscriptionPlanModel,
} from "../models/CatalogMeta";
import {
  ConfigurationModel,
  CouponModel,
  TaxationModel,
  TippingModel,
} from "../models/Configuration";
import { RestaurantModel } from "../models/Restaurant";
import { RiderModel } from "../models/Rider";
import { UserModel } from "../models/User";
import { ZoneModel } from "../models/Zone";

const DEFAULT_SCHEDULE = [
  { day: "SUN", isOpen: true, times: [{ startTime: "09:00", endTime: "23:59", maxOrder: 25 }] },
  { day: "MON", isOpen: true, times: [{ startTime: "09:00", endTime: "23:59", maxOrder: 25 }] },
  { day: "TUE", isOpen: true, times: [{ startTime: "09:00", endTime: "23:59", maxOrder: 25 }] },
  { day: "WED", isOpen: true, times: [{ startTime: "09:00", endTime: "23:59", maxOrder: 25 }] },
  { day: "THU", isOpen: true, times: [{ startTime: "09:00", endTime: "23:59", maxOrder: 25 }] },
  { day: "FRI", isOpen: true, times: [{ startTime: "12:00", endTime: "23:59", maxOrder: 25 }] },
  { day: "SAT", isOpen: true, times: [{ startTime: "09:00", endTime: "23:59", maxOrder: 25 }] },
];

async function runSeed() {
  await connectDatabase();
  console.log("Seeding Tayyar starter data (Mansoura, Egypt)...");

  await ConfigurationModel.findOneAndUpdate(
    {},
    {
      $setOnInsert: {
        currency: "EGP",
        currencySymbol: "ج.م",
        deliveryRate: 15,
        costType: "perKM",
        skipEmailVerification: true,
        skipMobileVerification: true,
        skipWhatsAppOTP: true,
        isMultiVendor: true,
        isPaidVersion: true,
        isAppLaunched: true,
        enableCustomerDemoMode: true,
        testOtp: "123456",
      },
    },
    { upsert: true, new: true },
  );

  await TippingModel.findOneAndUpdate(
    {},
    { $setOnInsert: { tipVariations: [10, 20, 30, 50], enabled: true } },
    { upsert: true },
  );

  await TaxationModel.findOneAndUpdate(
    {},
    { $setOnInsert: { taxationCharges: 0, enabled: false } },
    { upsert: true },
  );

  await AppVersionModel.findOneAndUpdate(
    {},
    {
      $setOnInsert: {
        customerAppVersion: { android: "1.0.0", ios: "1.0.0" },
        riderAppVersion: { android: "1.0.0", ios: "1.0.0" },
        restaurantAppVersion: { android: "1.0.0", ios: "1.0.0" },
      },
    },
    { upsert: true },
  );

  const zone = await ZoneModel.findOneAndUpdate(
    { title: "المنصورة - حي الجامعة والمشاية" },
    {
      $setOnInsert: {
        title: "المنصورة - حي الجامعة والمشاية",
        description: "نطاق التغطية الرئيسي في المنصورة، الدقهلية",
        tax: 0,
        isActive: true,
        location: {
          type: "Polygon",
          coordinates: [
            [
              [31.34, 31.01],
              [31.42, 31.01],
              [31.42, 31.08],
              [31.34, 31.08],
              [31.34, 31.01],
            ],
          ],
        },
      },
    },
    { upsert: true, new: true },
  );

  const adminPass = await hashPassword("Admin@123456");
  const demoPass = await hashPassword("Tayyar@123456");

  await UserModel.findOneAndUpdate(
    { email: "mahmoudsafwat118@gmail.com" },
    {
      $setOnInsert: {
        name: "Mahmoud Safwat",
        firstName: "Mahmoud",
        lastName: "Safwat",
        email: "mahmoudsafwat118@gmail.com",
        phone: "+201067278154",
        passwordHash: adminPass,
        userType: "ADMIN",
        userTypeId: "ADMIN",
        permissions: ["ALL"],
        isActive: true,
        emailIsVerified: true,
        phoneIsVerified: true,
        referralCode: "TYRADM01",
      },
    },
    { upsert: true, new: true },
  );

  const vendor = await UserModel.findOneAndUpdate(
    { email: "vendor@tayyar.eg" },
    {
      $setOnInsert: {
        name: "تاجر المنصورة - طيّار",
        firstName: "تاجر",
        lastName: "المنصورة",
        email: "vendor@tayyar.eg",
        phone: "+201011223344",
        passwordHash: demoPass,
        userType: "VENDOR",
        userTypeId: "VENDOR",
        permissions: ["ORDERS", "STORE"],
        isActive: true,
        emailIsVerified: true,
        phoneIsVerified: true,
        referralCode: "TYRVND01",
      },
    },
    { upsert: true, new: true },
  );

  await UserModel.findOneAndUpdate(
    { email: "customer@tayyar.eg" },
    {
      $setOnInsert: {
        name: "عميل المنصورة التجريبي",
        firstName: "عميل",
        lastName: "تجريبي",
        email: "customer@tayyar.eg",
        phone: "+201099887766",
        passwordHash: demoPass,
        userType: "CUSTOMER",
        isActive: true,
        emailIsVerified: true,
        phoneIsVerified: true,
        referralCode: "TYRCUS01",
        credits: 100,
        addresses: [
          {
            _id: new Types.ObjectId(),
            label: "المنزل",
            deliveryAddress: "شارع الجمهورية، حي الجامعة، المنصورة، الدقهلية",
            details: "عمارة 14 الدور الثالث",
            location: { type: "Point", coordinates: [31.3662, 31.0419] },
            selected: true,
          },
        ],
      },
    },
    { upsert: true, new: true },
  );

  const shopTypes = [
    {
      name: "مطاعم",
      slug: "restaurant",
      image: `${process.env.PUBLIC_BASE_URL || "http://localhost:8001"}/seed/shop-restaurants.png`,
      isActive: true,
    },
    {
      name: "سوبر ماركت",
      slug: "grocery",
      image: `${process.env.PUBLIC_BASE_URL || "http://localhost:8001"}/seed/shop-grocery.png`,
      isActive: true,
    },
    {
      name: "صيدليات",
      slug: "pharmacy",
      image: `${process.env.PUBLIC_BASE_URL || "http://localhost:8001"}/seed/shop-pharmacy.png`,
      isActive: true,
    },
  ];
  for (const st of shopTypes) {
    await ShopTypeModel.findOneAndUpdate({ slug: st.slug }, { $setOnInsert: st }, { upsert: true });
  }

  const cuisines = [
    {
      name: "مشويات",
      description: "كباب وكفتة وشيش طاووق على الفحم",
      image: `${process.env.PUBLIC_BASE_URL || "http://localhost:8001"}/seed/cuisine-grill.png`,
      shopType: "restaurant",
    },
    {
      name: "برجر وبيتزا",
      description: "وجبات سريعة ومخبوزات طازجة",
      image: `${process.env.PUBLIC_BASE_URL || "http://localhost:8001"}/seed/cuisine-burger.png`,
      shopType: "restaurant",
    },
    {
      name: "بقالة طازجة",
      description: "منتجات غذائية وألبان يومية",
      image: `${process.env.PUBLIC_BASE_URL || "http://localhost:8001"}/seed/cuisine-market.png`,
      shopType: "grocery",
    },
  ];
  for (const c of cuisines) {
    await CuisineModel.findOneAndUpdate({ name: c.name }, { $setOnInsert: c }, { upsert: true });
  }

  const garlicOptId = new Types.ObjectId();
  const spicyOptId = new Types.ObjectId();
  const sauceAddonId = new Types.ObjectId();

  const grillStore = await RestaurantModel.findOneAndUpdate(
    { unique_restaurant_id: "TYR-STORE-001" },
    {
      $setOnInsert: {
        name: "طيّار جريل - المنصورة",
        username: "tayyargrill",
        passwordHash: demoPass,
        slug: "tayyar-grill-mansoura",
        unique_restaurant_id: "TYR-STORE-001",
        orderPrefix: "TYR",
        orderId: 100,
        owner: vendor._id,
        zone: zone._id,
        address: "شارع المشاية السفلية، المنصورة، الدقهلية",
        city: "المنصورة",
        phone: "+201022334455",
        image: `${process.env.PUBLIC_BASE_URL || "http://localhost:8001"}/seed/store-tayyar-grill.png`,
        logo: `${process.env.PUBLIC_BASE_URL || "http://localhost:8001"}/seed/logo-tayyar-grill.png`,
        shopType: "restaurant",
        cuisines: ["مشويات", "برجر وبيتزا"],
        deliveryTime: 25,
        minimumOrder: 50,
        tax: 0,
        commissionRate: 15,
        isActive: true,
        isAvailable: true,
        isSingleVendorDefault: true,
        enableNotification: true,
        location: { type: "Point", coordinates: [31.3785, 31.0409] },
        deliveryBounds: zone.location,
        deliveryInfo: { minDeliveryFee: 15, deliveryDistance: 12, deliveryFee: 5 },
        deliveryOptions: { delivery: true, pickup: true },
        openingTimes: DEFAULT_SCHEDULE,
        scheduleTimings: DEFAULT_SCHEDULE,
        options: [
          {
            _id: garlicOptId,
            title: "ثومية كريمي",
            description: "إضافة صوص ثومية",
            price: 15,
            isOutOfStock: false,
          },
          {
            _id: spicyOptId,
            title: "صوص حار",
            description: "صوص شطة حار",
            price: 10,
            isOutOfStock: false,
          },
        ],
        addons: [
          {
            _id: sauceAddonId,
            title: "إضافات الصوص",
            description: "اختر الصوصات المفضلة",
            quantityMinimum: 0,
            quantityMaximum: 2,
            options: [String(garlicOptId), String(spicyOptId)],
          },
        ],
        categories: [
          {
            _id: new Types.ObjectId(),
            title: "المشويات",
            image: `${process.env.PUBLIC_BASE_URL || "http://localhost:8001"}/seed/cat-grills.png`,
            description: "أشهى المشويات على الفحم",
            foods: [
              {
                _id: new Types.ObjectId(),
                title: "وجبة كفتة مشوية على الفحم",
                description: "كفتة بلدي مشوية مع أرز بسمتي وسلطة طحينة وعيش طازج",
                image: `${process.env.PUBLIC_BASE_URL || "http://localhost:8001"}/seed/food-kofta.png`,
                isActive: true,
                isOutOfStock: false,
                isPopular: true,
                variations: [
                  {
                    _id: new Types.ObjectId(),
                    title: "ربع كيلو",
                    price: 185,
                    discounted: 165,
                    addons: [String(sauceAddonId)],
                    isOutOfStock: false,
                  },
                  {
                    _id: new Types.ObjectId(),
                    title: "نصف كيلو",
                    price: 340,
                    discounted: 0,
                    addons: [String(sauceAddonId)],
                    isOutOfStock: false,
                  },
                ],
              },
              {
                _id: new Types.ObjectId(),
                title: "نصف فرخة تكا مشوية",
                description: "نصف فرخة متبلة بتتبيلة التكا الخاصة مع بطاطس محمرة",
                image: `${process.env.PUBLIC_BASE_URL || "http://localhost:8001"}/seed/food-tikka.png`,
                isActive: true,
                isOutOfStock: false,
                isPopular: true,
                variations: [
                  {
                    _id: new Types.ObjectId(),
                    title: "وجبة فردية",
                    price: 195,
                    discounted: 0,
                    addons: [String(sauceAddonId)],
                    isOutOfStock: false,
                  },
                ],
              },
            ],
          },
          {
            _id: new Types.ObjectId(),
            title: "البرجر",
            image: `${process.env.PUBLIC_BASE_URL || "http://localhost:8001"}/seed/cat-burgers.png`,
            description: "ساندوتشات برجر لحم صافي",
            foods: [
              {
                _id: new Types.ObjectId(),
                title: "سماش برجر كلاسيك",
                description: "دبل سماش برجر لحم بقري مع جبنة شيدر وصوص خاص",
                image: `${process.env.PUBLIC_BASE_URL || "http://localhost:8001"}/seed/food-smash.png`,
                isActive: true,
                isOutOfStock: false,
                isPopular: true,
                variations: [
                  {
                    _id: new Types.ObjectId(),
                    title: "ساندوتش",
                    price: 145,
                    discounted: 129,
                    addons: [String(sauceAddonId)],
                    isOutOfStock: false,
                  },
                  {
                    _id: new Types.ObjectId(),
                    title: "كومبو مع بطاطس",
                    price: 185,
                    discounted: 0,
                    addons: [String(sauceAddonId)],
                    isOutOfStock: false,
                  },
                ],
              },
            ],
          },
        ],
      },
    },
    { upsert: true, new: true },
  );

  await RestaurantModel.findOneAndUpdate(
    { unique_restaurant_id: "TYR-STORE-002" },
    {
      $setOnInsert: {
        name: "ماركت النيل - المنصورة",
        username: "nilemarket",
        passwordHash: demoPass,
        slug: "nile-market-mansoura",
        unique_restaurant_id: "TYR-STORE-002",
        orderPrefix: "NIL",
        orderId: 100,
        owner: vendor._id,
        zone: zone._id,
        address: "حي توريل، المنصورة، الدقهلية",
        city: "المنصورة",
        phone: "+201033445566",
        image: `${process.env.PUBLIC_BASE_URL || "http://localhost:8001"}/seed/store-nile-market.png`,
        logo: `${process.env.PUBLIC_BASE_URL || "http://localhost:8001"}/seed/logo-nile-market.png`,
        shopType: "grocery",
        cuisines: ["بقالة طازجة"],
        deliveryTime: 20,
        minimumOrder: 60,
        tax: 0,
        commissionRate: 12,
        isActive: true,
        isAvailable: true,
        isSingleVendorDefault: false,
        location: { type: "Point", coordinates: [31.3895, 31.0442] },
        deliveryBounds: zone.location,
        deliveryInfo: { minDeliveryFee: 15, deliveryDistance: 12, deliveryFee: 5 },
        deliveryOptions: { delivery: true, pickup: true },
        openingTimes: DEFAULT_SCHEDULE,
        scheduleTimings: DEFAULT_SCHEDULE,
        categories: [
          {
            _id: new Types.ObjectId(),
            title: "الألبان والمشروبات",
            foods: [
              {
                _id: new Types.ObjectId(),
                title: "لبن طبيعي طازج 1 لتر",
                description: "حليب كامل الدسم مبستر",
                image: `${process.env.PUBLIC_BASE_URL || "http://localhost:8001"}/seed/food-milk.png`,
                isActive: true,
                isOutOfStock: false,
                variations: [
                  {
                    _id: new Types.ObjectId(),
                    title: "عبوة 1 لتر",
                    price: 48,
                    discounted: 0,
                    addons: [],
                    isOutOfStock: false,
                  },
                ],
              },
            ],
          },
        ],
      },
    },
    { upsert: true, new: true },
  );

  await UserModel.updateOne({ _id: vendor._id }, { $addToSet: { restaurants: grillStore._id } });

  await RiderModel.findOneAndUpdate(
    { username: "rider1" },
    {
      $setOnInsert: {
        name: "كابتن محمود طيّار",
        username: "rider1",
        email: "rider@tayyar.eg",
        passwordHash: demoPass,
        phone: "+201055667788",
        available: true,
        isActive: true,
        vehicleType: "motorcycle",
        zone: zone._id,
        timeZone: "Africa/Cairo",
        location: { type: "Point", coordinates: [31.376, 31.04] },
      },
    },
    { upsert: true },
  );

  await BannerModel.findOneAndUpdate(
    { slug: "mansoura-launch-offer" },
    {
      $setOnInsert: {
        title: "عروض إطلاق طيّار في المنصورة",
        description: "استخدم كود TAYYAR20 لخصم 20% على أول طلب",
        action: "Navigate",
        screen: "RestaurantDetail",
        file: `${process.env.PUBLIC_BASE_URL || "http://localhost:8001"}/seed/banner-mansoura.png`,
        slug: "mansoura-launch-offer",
        shopType: "restaurant",
        buttonText: "اطلب الآن",
      },
    },
    { upsert: true },
  );

  await CouponModel.findOneAndUpdate(
    { title: "TAYYAR20" },
    {
      $setOnInsert: {
        title: "TAYYAR20",
        discount: 20,
        enabled: true,
        lifeTimeActive: true,
        couponType: "PERCENTAGE",
      },
    },
    { upsert: true },
  );

  await SubscriptionPlanModel.findOneAndUpdate(
    { productId: "tayyar_plus_monthly" },
    {
      $setOnInsert: {
        productId: "tayyar_plus_monthly",
        productName: "Tayyar Plus الشهري",
        amount: 99,
        interval: "month",
        intervalCount: 1,
        discountPercent: 10,
        isActive: true,
      },
    },
    { upsert: true },
  );

  console.log("Seed completed successfully!");
  await disconnectDatabase();
}

runSeed().catch(async (err) => {
  console.error("Seed failed:", err);
  await disconnectDatabase();
  process.exit(1);
});
