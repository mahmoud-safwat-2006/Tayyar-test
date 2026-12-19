import { Request, Response, Router } from "express";
import { env } from "../config/env";
import { isDatabaseConnected } from "../db/connection";
import { isValidObjectId, serializeOrder } from "../graphql/resolvers/helpers";
import { OrderModel } from "../models/Order";
import { RestaurantModel } from "../models/Restaurant";
import { getPubSub, PUBSUB_EVENTS } from "../pubsub";

export const restRouter = Router();

restRouter.get("/health", (_req: Request, res: Response) => {
  res.json({
    ok: true,
    service: "tayyar-backend",
    status: "healthy",
    uptimeSeconds: Math.round(process.uptime()),
    dbConnected: isDatabaseConnected(),
    timestamp: new Date().toISOString(),
  });
});

restRouter.get("/ready", (_req: Request, res: Response) => {
  const ready = isDatabaseConnected();
  res.status(ready ? 200 : 503).json({
    ok: ready,
    dbConnected: ready,
    timestamp: new Date().toISOString(),
  });
});

restRouter.get("/paypal", async (req: Request, res: Response) => {
  try {
    const orderIdParam = String(req.query.id ?? "").trim();
    if (!orderIdParam) {
      res.status(400).send("<h2>Missing order id</h2>");
      return;
    }

    const filter = isValidObjectId(orderIdParam)
      ? { $or: [{ _id: orderIdParam }, { orderId: orderIdParam }] }
      : { orderId: orderIdParam };

    const orderDoc = await OrderModel.findOne(filter)
      .populate("user")
      .populate("restaurant")
      .populate("rider")
      .populate("zone");

    if (!orderDoc) {
      res.status(404).send("<h2>Order not found</h2>");
      return;
    }

    orderDoc.paymentStatus = "PAID";
    orderDoc.paidAmount = orderDoc.orderAmount;
    await orderDoc.save();

    const serialized = serializeOrder(orderDoc as unknown as Record<string, unknown>);
    const userId =
      orderDoc.user && typeof orderDoc.user === "object" && "_id" in orderDoc.user
        ? String((orderDoc.user as { _id: unknown })._id)
        : String(orderDoc.user);

    const pubsub = getPubSub();
    await pubsub.publish(PUBSUB_EVENTS.PAYMENT_SUCCESS, {
      subscriptionPaymentSuccess: {
        userId,
        orderId: orderDoc.orderId,
        orderObjId: String(orderDoc._id),
        orderStatus: orderDoc.orderStatus,
        paymentMethod: orderDoc.paymentMethod,
        paymentStatus: orderDoc.paymentStatus,
      },
    });
    await pubsub.publish(PUBSUB_EVENTS.ORDER_UPDATED, {
      subscriptionOrder: serialized,
      orderDocId: String(orderDoc._id),
      orderId: orderDoc.orderId,
    });

    if (req.headers.accept?.includes("application/json")) {
      res.json({
        success: true,
        orderId: orderDoc.orderId,
        paymentStatus: orderDoc.paymentStatus,
      });
      return;
    }

    res.send(`<!doctype html>
<html lang="ar" dir="rtl">
<head><meta charset="utf-8"><title>تم الدفع بنجاح - طيّار</title></head>
<body style="font-family:sans-serif;text-align:center;padding:48px;background:#f8fafc;">
  <h1 style="color:#16a34a;">تم تأكيد الدفع بنجاح</h1>
  <p>رقم الطلب: <strong>${orderDoc.orderId}</strong></p>
  <p>يمكنك العودة للتطبيق الآن.</p>
</body>
</html>`);
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : "Payment callback failed",
    });
  }
});

restRouter.get("/stripe/account", async (req: Request, res: Response) => {
  const accountId = String(req.query.accountId ?? req.query.restaurantId ?? "").trim();
  if (accountId && isValidObjectId(accountId)) {
    const store = await RestaurantModel.findById(accountId);
    if (store) {
      res.json({
        success: true,
        stripeAccountId: store.stripeAccountId || `acct_tayyar_${String(store._id).slice(-8)}`,
        detailsSubmitted: store.stripeDetailsSubmitted,
        chargesEnabled: store.stripeDetailsSubmitted,
        payoutsEnabled: store.stripeDetailsSubmitted,
      });
      return;
    }
  }
  res.json({
    success: true,
    publishableKeyConfigured: Boolean(env.STRIPE_PUBLISHABLE_KEY),
    detailsSubmitted: false,
  });
});

restRouter.post("/stripe/account", async (req: Request, res: Response) => {
  const restaurantId = String(req.body?.restaurantId ?? req.query.restaurantId ?? "").trim();
  if (restaurantId && isValidObjectId(restaurantId)) {
    const acctId = `acct_tayyar_${restaurantId.slice(-8)}`;
    const store = await RestaurantModel.findByIdAndUpdate(
      restaurantId,
      { stripeAccountId: acctId, stripeDetailsSubmitted: true },
      { new: true },
    );
    if (store) {
      res.json({
        success: true,
        accountId: acctId,
        detailsSubmitted: true,
        url: `${env.PUBLIC_BASE_URL}/stripe/account?accountId=${restaurantId}`,
      });
      return;
    }
  }
  res.json({
    success: true,
    accountId: "acct_tayyar_sandbox",
    detailsSubmitted: true,
    url: `${env.PUBLIC_BASE_URL}/stripe/account`,
  });
});
