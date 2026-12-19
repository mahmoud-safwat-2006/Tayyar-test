export interface IReceiptAddonOption {
  title?: string | null;
  price?: number | null;
}

export interface IReceiptAddon {
  title?: string | null;
  options?: ReadonlyArray<IReceiptAddonOption> | null;
}

export interface IReceiptItem {
  title?: string | null;
  quantity?: number | null;
  variation?: {
    title?: string | null;
    price?: number | null;
  } | null;
  addons?: ReadonlyArray<IReceiptAddon> | null;
}

export interface IReceiptOrder {
  orderId?: string | null;
  isPickedUp?: boolean | null;
  isPickedup?: boolean | null;
  paymentMethod?: string | null;
  instructions?: string | null;
  currencySymbol?: string | null;
  taxationAmount?: number | null;
  tipping?: number | null;
  orderAmount?: number | null;
  deliveryCharges?: number | null;
  deliveryAddress?: {
    label?: string | null;
    details?: string | null;
    deliveryAddress?: string | null;
  } | null;
  user?: {
    email?: string | null;
    phone?: string | null;
    name?: string | null;
  } | null;
  items?: ReadonlyArray<IReceiptItem> | null;
}

const wrapAddress = (address: string, maxLength = 48): string[] => {
  const words = address.split(" ");
  const lines: string[] = [];
  let currentLine = "";

  for (const word of words) {
    if ((currentLine + word).length > maxLength) {
      lines.push(currentLine.trim());
      currentLine = word + " ";
    } else {
      currentLine += word + " ";
    }
  }

  if (currentLine.trim()) lines.push(currentLine.trim());
  return lines;
};

export const formatReceiptOld = (order: IReceiptOrder): string => {
  const breakIntoLines = (
    text: string,
    maxChars = 48,
    indentSpaces = 4,
  ): string => {
    if (!text) return "";

    const indent = " ".repeat(indentSpaces);
    const words = text.split(/\s+/);
    const segments: string[] = [];
    let current = "";
    let lineIndex = 0;

    const limitForIndex = (index: number) =>
      index === 0 ? maxChars : maxChars - indentSpaces;

    for (let w = 0; w < words.length; w++) {
      const word = words[w];
      let limit = limitForIndex(lineIndex);

      if (word.length > limit) {
        if (current.length > 0) {
          segments.push(current.trim());
          current = "";
          lineIndex++;
          limit = limitForIndex(lineIndex);
        }

        let start = 0;
        const firstChunkSize = limit;
        segments.push(word.slice(start, start + firstChunkSize));
        start += firstChunkSize;
        lineIndex++;

        const subsequentLimit = limitForIndex(lineIndex);
        while (start < word.length) {
          const chunk = word.slice(start, start + subsequentLimit);
          segments.push(chunk);
          start += subsequentLimit;
          lineIndex++;
        }

        continue;
      }

      const candidate = current.length === 0 ? word : `${current} ${word}`;
      if (candidate.length <= limit) {
        current = candidate;
      } else if (current.length > 0) {
        segments.push(current.trim());
        current = word;
        lineIndex++;
      } else {
        segments.push(word);
        lineIndex++;
        current = "";
      }
    }

    if (current.length > 0) {
      segments.push(current.trim());
    }

    return segments
      .map((seg, idx) => (idx === 0 ? seg : indent + seg))
      .join("\n");
  };

  const isPickup = Boolean(order.isPickedUp ?? order.isPickedup);
  const address = isPickup
    ? "PICKUP"
    : breakIntoLines(
        `${order.deliveryAddress?.label || ""} ${order.deliveryAddress?.details || order.deliveryAddress?.deliveryAddress || ""}`.trim(),
      );

  const email = order.user?.email;
  const phone = order.user?.phone;
  const tax = Number(order.taxationAmount ?? 0);
  const tip = Number(order.tipping ?? 0);
  const orderAmount = Number(order.orderAmount ?? 0);
  const deliveryCharges = Number(order.deliveryCharges ?? 0);
  const currencySymbol = order.currencySymbol?.trim() || "EGP";
  const orderId = order.orderId ?? "-";
  const paymentMethod = order.paymentMethod ?? "-";

  const itemsText = (order.items ?? [])
    .map((item) => {
      const addonsText = (item.addons ?? [])
        .map(
          (addon) =>
            `${addon.title ?? ""}: ${(addon.options ?? [])
              .map(
                (option) =>
                  `${option.title ?? ""} ${Number(option.price ?? 0)}`,
              )
              .join(", ")}`,
        )
        .join("; ");

      const variationText = item.variation?.title
        ? ` (${item.variation.title})`
        : "";

      const addonsSection = addonsText ? `\n     + ${addonsText}` : "";
      const itemPrice = Number(item.variation?.price ?? 0);

      return `${Number(item.quantity ?? 0)}x ${String(item.title ?? "")}${variationText}   ${currencySymbol}${itemPrice.toFixed(
        2,
      )}${addonsSection}`;
    })
    .join("\n");

  const text = `
                                    Date: ${new Date().toLocaleString()}
                                  
                  Order Receipt
                  -------------

    --- Customer Details -----------------------
    Customer: ${email || "-"}
    Phone: ${phone || "-"}
    Address: 
    ${address}

    --- Order Details --------------------------
    Order ID: ${orderId}
    Payment Method: ${paymentMethod}
    Order Type: ${isPickup ? "Pick up" : "Delivery"}

    --- Items ----------------------------------
    ${itemsText}

    --- Surcharge ------------------------------
    Tax:           ${currencySymbol}${tax.toFixed(2)}
    Tip:           ${currencySymbol}${tip.toFixed(2)}
    Delivery ch.:  ${currencySymbol}${deliveryCharges.toFixed(2)}

    --------------------------------------------
    Total:         ${currencySymbol}${orderAmount.toFixed(2)}

    --------------------------------------------
    Thank you for your business!
`;

  return text;
};

export const formatReceipt = (order: IReceiptOrder): string => {
  const isPickup = Boolean(order.isPickedUp ?? order.isPickedup);
  const address = isPickup
    ? "PICKUP"
    : `${order.deliveryAddress?.label || ""} ${order.deliveryAddress?.deliveryAddress || order.deliveryAddress?.details || ""}`.trim();

  const addressLines = wrapAddress(address);

  const email = order.user?.email;
  const phone = order.user?.phone;
  const name = order.user?.name;
  const tax = Number(order.taxationAmount ?? 0);
  const tip = Number(order.tipping ?? 0);
  const orderAmount = Number(order.orderAmount ?? 0);
  const deliveryCharges = Number(order.deliveryCharges ?? 0);
  const currencySymbol = order.currencySymbol?.trim() || "EGP";
  const orderId = order.orderId ?? "-";
  const paymentMethod = order.paymentMethod ?? "-";
  const instructions = order.instructions;

  const itemsText = (order.items ?? [])
    .map((item) => {
      const addonsText = (item.addons ?? [])
        .map(
          (addon) =>
            `${addon.title ?? ""}: ${(addon.options ?? [])
              .map(
                (option) =>
                  `${option.title ?? ""} [R]${currencySymbol}${Number(option.price ?? 0)}`,
              )
              .join(", ")}`,
        )
        .join("\n - ");

      const variationText = item.variation?.title
        ? ` (${item.variation.title})`
        : "";

      const addonsSection = addonsText ? `\n - ${addonsText}` : "";
      const itemPrice = Number(item.variation?.price ?? 0);

      return `${Number(item.quantity ?? 0)}x ${String(item.title ?? "")}${variationText}   [R]${currencySymbol}${itemPrice.toFixed(
        2,
      )}${addonsSection}`;
    })
    .join("\n");

  const text = `
[R]Date: ${new Date().toLocaleString()}
  
[C]*** ORDER RECEIPT ***
[C]================================

[L]--- Customer Details -----------------------
[L]Customer: ${name || email || "-"}
[L]Phone: ${phone || "-"}
[L]Address:
${addressLines.map((line) => `[L]${line}`).join("\n")}

[L]--- Order Details --------------------------
[L]Order ID: ${orderId}
[L]Payment Method: ${paymentMethod}
[L]Order Type: ${isPickup ? "Pick up" : "Delivery"}

[L]--- Items ----------------------------------
${itemsText}

[L]--- Surcharge ------------------------------
[L]Tax:           ${currencySymbol}${tax.toFixed(2)}
[L]Tip:           ${currencySymbol}${tip.toFixed(2)}
[L]Delivery ch.:  ${currencySymbol}${deliveryCharges.toFixed(2)}

${instructions ? "[L]--- Instructions ------------------------------" : ""}
${instructions ? `[L]${instructions}` : ""}

[R]--------------------------------------------
[R]<b>Total: ${currencySymbol}${orderAmount.toFixed(2)}</b>
[R]--------------------------------------------

[C]Thank you for your business!
`;

  return text;
};
