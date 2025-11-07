import { CartItem } from "../models/cartModel.js";
import { Product } from "../models/productModel.js";
import sendMail from "../mailer.js";

export const getCart = async (req, res) => {
  try {
    const cart = await CartItem.find().populate("productId");
    const total = cart.reduce(
      (sum, item) => sum + item.productId.price * item.qty,
      0
    );
    res.json({ cart, total });
  } catch (err) {
    res.status(500).json({ message: "Error fetching cart", error: err });
  }
};

export const addToCart = async (req, res) => {
  try {
    const { productId, qty } = req.body;
    const product = await Product.findById(productId);

    if (!product) return res.status(404).json({ message: "Product not found" });

    const existingItem = await CartItem.findOne({ productId });
    if (existingItem) {
      existingItem.qty += qty;
      await existingItem.save();
      return res.json(existingItem);
    }

    const newItem = await CartItem.create({ productId, qty });
    res.status(201).json(newItem);
  } catch (err) {
    res.status(500).json({ message: "Error adding to cart", error: err });
  }
};

export const removeFromCart = async (req, res) => {
  try {
    await CartItem.findByIdAndDelete(req.params.id);
    res.json({ message: "Item removed" });
  } catch (err) {
    res.status(500).json({ message: "Error removing item", error: err });
  }
};


export const checkout = async (req, res) => {
  try {
    const { cartItems, email } = req.body;

     
    if (!cartItems || cartItems.length === 0) {
      return res
        .status(400)
        .json({ message: "No cart items selected for checkout" });
    }

    
    const selectedCartItems = await CartItem.find({
      _id: { $in: cartItems },
    }).populate("productId");

    if (selectedCartItems.length === 0) {
      return res
        .status(404)
        .json({ message: "Selected cart items not found" });
    }

     
    const total = selectedCartItems.reduce(
      (sum, item) => sum + item.productId.price * item.qty,
      0
    );

     
    const receipt = {
      receiptId: "R" + Math.floor(Math.random() * 1000000),
      items: selectedCartItems.map((item) => ({
        name: item.productId.name,
        qty: item.qty,
        price: item.productId.price,
        subtotal: item.productId.price * item.qty,
      })),
      total,
      timestamp: new Date().toISOString(),
    };

     
    await sendMail(
      email,
      "🧾 Vibe Commerce | Checkout Confirmation",
      `
        <h2>Thank you for shopping with Vibe Commerce!</h2>
        <p>Your order has been placed successfully.</p>
        <p><strong>Receipt ID:</strong> ${receipt.receiptId}</p>
        <p><strong>Total:</strong> ₹${receipt.total}</p>
        <p>Date: ${new Date(receipt.timestamp).toLocaleString()}</p>
        <br/>
        <p>We’ll notify you once your order is shipped 🚚</p>
      `
    );

    
    await CartItem.deleteMany({ _id: { $in: cartItems } });

   
    res.json({ message: "Checkout successful", receipt });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Checkout failed", error: err.message });
  }
};
