/*
  Sughra's Mart — Shared Cart Engine
  ----------------------------------
  Used by index.html and every product page under /products/ (for example
  /products/dahi-pakoriyan/index.html) so the shopping cart is identical
  and shared across the whole site.

  This file does NOT touch the page's HTML or CSS. It only provides plain
  functions for: storing the cart, doing the maths, and building the
  WhatsApp order message. Each page keeps its own visible cart markup and
  calls these functions from its own small script block.

  Storage key and item shape are fixed and must not change, or pages will
  stop sharing a cart with each other:

    localStorage key: "sughraMartCartV1"
    item shape: { cartKey, id, name, variationLabel, price, pack, quantity }
    cartKey: "<id>" for a product with no variant, e.g. "1"
             "<id>__<variationLabel>" for a product with a variant, e.g. "2__250g"
*/
(function (window) {
  "use strict";

  var STORAGE_KEY = "sughraMartCartV1";
  var WHATSAPP_NUMBER = "923335513428";

  // Product id -> image path. Used only to show a thumbnail in the cart
  // drawer; it is NOT stored in the cart item, so the saved item shape
  // stays exactly { cartKey, id, name, variationLabel, price, pack, quantity }.
  var PRODUCT_IMAGES = {
    1: "/images/frozen-besan-bhallay-12pcs.jpg",
    2: "/images/dahi-pakoriyan.jpg",
    3: "/images/dahi-boondi.jpg",
    4: "/images/sarson-ka-tail.jpg"
  };

  function getProductImage(id) {
    return PRODUCT_IMAGES[id] || "";
  }

  function formatPrice(price) {
    return "Rs. " + Number(price || 0).toLocaleString("en-PK");
  }

  function escapeHTML(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (char) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[char];
    });
  }

  function makeCartKey(id, variationLabel) {
    return variationLabel ? id + "__" + variationLabel : String(id);
  }

  // Reads the cart from localStorage. Always returns an array, even if
  // storage is empty, corrupted, or unavailable (e.g. private browsing).
  function loadCart() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      var parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(function (item) {
        return item && typeof item === "object" && item.cartKey && item.id != null;
      });
    } catch (error) {
      return [];
    }
  }

  // Saves the cart to localStorage. Returns true on success, false if
  // storage failed (page still works, it just won't persist this time).
  function saveCart(cart) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cart || []));
      return true;
    } catch (error) {
      return false;
    }
  }

  // Adds an item to the cart (or increases its quantity if the same
  // product + variant is already in the cart). Returns a NEW cart array;
  // it does not modify the array you pass in.
  //   item: { id, name, variationLabel (string or null/undefined), price, pack, quantity }
  function addItem(cart, item) {
    var quantity = Number(item && item.quantity);
    if (!Number.isInteger(quantity) || quantity < 1) quantity = 1;
    var variationLabel = item.variationLabel || null;
    var cartKey = makeCartKey(item.id, variationLabel);
    var nextCart = (cart || []).slice();
    var existing = nextCart.find(function (cartItem) { return cartItem.cartKey === cartKey; });
    if (existing) {
      existing.quantity += quantity;
    } else {
      nextCart.push({
        cartKey: cartKey,
        id: item.id,
        name: item.name,
        variationLabel: variationLabel,
        price: Number(item.price) || 0,
        pack: item.pack || "",
        quantity: quantity
      });
    }
    return nextCart;
  }

  // Changes an item's quantity by `change` (can be negative). Removes the
  // item once its quantity reaches zero or below. Returns a NEW cart array.
  function changeQuantity(cart, cartKey, change) {
    var nextCart = (cart || [])
      .map(function (item) {
        if (item.cartKey !== cartKey) return item;
        return Object.assign({}, item, { quantity: item.quantity + change });
      })
      .filter(function (item) { return item.quantity > 0; });
    return nextCart;
  }

  // Removes one item entirely, regardless of its quantity.
  function removeItem(cart, cartKey) {
    return (cart || []).filter(function (item) { return item.cartKey !== cartKey; });
  }

  // Returns { totalQuantity, totalPrice } for the whole cart.
  function cartTotals(cart) {
    return (cart || []).reduce(
      function (totals, item) {
        totals.totalQuantity += item.quantity;
        totals.totalPrice += item.price * item.quantity;
        return totals;
      },
      { totalQuantity: 0, totalPrice: 0 }
    );
  }

  // Builds the exact WhatsApp order message text (same wording the
  // homepage already uses), listing every product, size, quantity and price.
  function buildWhatsAppMessage(cart) {
    var lines = (cart || []).map(function (item, index) {
      var nameLine = item.variationLabel
        ? item.name + " — " + item.variationLabel
        : item.name + " (" + item.pack + ")";
      return (
        (index + 1) + ". " + nameLine + "\n" +
        "   Quantity: " + item.quantity + "\n" +
        "   Unit Price: " + formatPrice(item.price) + "\n" +
        "   Total: " + formatPrice(item.price * item.quantity)
      );
    });
    var total = cartTotals(cart).totalPrice;
    return [
      "Assalam-o-Alaikum Sughra's Mart!",
      "",
      "I would like to place the following order:",
      "",
      lines.join("\n"),
      "",
      "Order Subtotal: " + formatPrice(total),
      "",
      "Please confirm product availability, delivery charges,",
      "final total and available payment/delivery arrangements.",
      "",
      "Thank you."
    ].join("\n");
  }

  // Full wa.me URL with the order message already encoded, ready to open.
  function whatsappOrderUrl(cart) {
    return "https://wa.me/" + WHATSAPP_NUMBER + "?text=" + encodeURIComponent(buildWhatsAppMessage(cart));
  }

  window.SughraCart = {
    STORAGE_KEY: STORAGE_KEY,
    WHATSAPP_NUMBER: WHATSAPP_NUMBER,
    formatPrice: formatPrice,
    escapeHTML: escapeHTML,
    getProductImage: getProductImage,
    makeCartKey: makeCartKey,
    loadCart: loadCart,
    saveCart: saveCart,
    addItem: addItem,
    changeQuantity: changeQuantity,
    removeItem: removeItem,
    cartTotals: cartTotals,
    buildWhatsAppMessage: buildWhatsAppMessage,
    whatsappOrderUrl: whatsappOrderUrl
  };
})(window);
