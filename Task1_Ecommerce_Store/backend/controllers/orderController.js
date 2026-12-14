const mongoose = require('mongoose');
const Order = require('../models/Order');
const Product = require('../models/Product');

/**
 * Normalize shippingAddress whether provided as a structured object or plain string.
 */
const parseShippingAddress = (rawAddress, fallbackName) => {
  if (!rawAddress) return null;

  if (typeof rawAddress === 'string') {
    const trimmed = rawAddress.trim();
    if (!trimmed) return null;
    return {
      fullName: fallbackName || 'Customer',
      address: trimmed,
      city: 'N/A',
      state: 'N/A',
      postalCode: '000000',
      country: 'India',
      notes: '',
    };
  }

  if (typeof rawAddress === 'object') {
    const { fullName, address, city, state, postalCode, country, notes } = rawAddress;
    if (!fullName || !address || !city || !state || !postalCode) {
      return null;
    }
    return {
      fullName: String(fullName).trim(),
      address: String(address).trim(),
      city: String(city).trim(),
      state: String(state).trim(),
      postalCode: String(postalCode).trim(),
      country: country ? String(country).trim() : 'India',
      notes: notes ? String(notes).trim() : '',
    };
  }

  return null;
};

/**
 * @desc    Create a new Cash on Delivery order
 * @route   POST /api/orders
 * @access  Private
 */
const createOrder = async (req, res, next) => {
  const decrementedItems = [];

  try {
    const { products, shippingAddress, phone, paymentMethod } = req.body;

    if (!Array.isArray(products) || products.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Your order must include at least one product.',
      });
    }

    const parsedAddress = parseShippingAddress(shippingAddress, req.user.name);
    if (!parsedAddress) {
      return res.status(400).json({
        success: false,
        message: 'Please provide complete shipping details (full name, address, city, state, and postal code).',
      });
    }

    const cleanPhone = phone ? String(phone).trim() : '';
    if (!cleanPhone || !/^[+\d\s()-]{7,20}$/.test(cleanPhone)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid contact phone number.',
      });
    }

    if (paymentMethod && paymentMethod !== 'Cash on Delivery') {
      return res.status(400).json({
        success: false,
        message: 'Only Cash on Delivery is supported at this time.',
      });
    }

    // Aggregate quantities in case duplicate product IDs were sent
    const quantityMap = new Map();
    for (const item of products) {
      const productId = item.product || item.productId || item._id;
      const qty = Number(item.quantity);

      if (!productId || !mongoose.Types.ObjectId.isValid(productId)) {
        return res.status(400).json({
          success: false,
          message: 'One or more products have an invalid product ID.',
        });
      }

      if (!Number.isInteger(qty) || qty < 1) {
        return res.status(400).json({
          success: false,
          message: 'Product quantity must be a positive integer.',
        });
      }

      const key = String(productId);
      quantityMap.set(key, (quantityMap.get(key) || 0) + qty);
    }

    const orderItems = [];
    let calculatedTotal = 0;

    for (const [productId, qty] of quantityMap.entries()) {
      const updatedProduct = await Product.findOneAndUpdate(
        { _id: productId, stock: { $gte: qty } },
        { $inc: { stock: -qty } },
        { new: true }
      );

      if (!updatedProduct) {
        const existing = await Product.findById(productId);
        // Rollback already-decremented stock
        for (const dec of decrementedItems) {
          await Product.findByIdAndUpdate(dec.productId, { $inc: { stock: dec.qty } });
        }

        if (!existing) {
          return res.status(404).json({
            success: false,
            message: 'One of the selected products no longer exists.',
          });
        }
        return res.status(400).json({
          success: false,
          message: `Insufficient stock for "${existing.name}". Only ${existing.stock} left.`,
        });
      }

      decrementedItems.push({ productId, qty });

      const lineTotal = updatedProduct.price * qty;
      calculatedTotal += lineTotal;

      orderItems.push({
        product: updatedProduct._id,
        name: updatedProduct.name,
        image: updatedProduct.image,
        price: updatedProduct.price,
        quantity: qty,
      });
    }

    const totalAmount = Number(calculatedTotal.toFixed(2));

    const order = await Order.create({
      user: req.user._id,
      products: orderItems,
      totalAmount,
      shippingAddress: parsedAddress,
      phone: cleanPhone,
      paymentMethod: 'Cash on Delivery',
      orderStatus: 'Pending',
    });

    res.status(201).json({
      success: true,
      message: 'Order placed successfully.',
      order,
    });
  } catch (error) {
    // Rollback stock if order creation fails
    for (const dec of decrementedItems) {
      await Product.findByIdAndUpdate(dec.productId, { $inc: { stock: dec.qty } }).catch(() => {});
    }
    next(error);
  }
};

/**
 * @desc    Get orders for the logged-in user
 * @route   GET /api/orders/my-orders
 * @access  Private
 */
const getMyOrders = async (req, res, next) => {
  try {
    const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 });
    res.status(200).json({
      success: true,
      count: orders.length,
      orders,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get single order details by MongoDB _id or orderId
 * @route   GET /api/orders/:id
 * @access  Private (Owner or Admin)
 */
const getOrderById = async (req, res, next) => {
  try {
    const idParam = req.params.id;
    let order = null;

    if (mongoose.Types.ObjectId.isValid(idParam)) {
      order = await Order.findById(idParam).populate('user', 'name email');
    }

    if (!order) {
      order = await Order.findOne({ orderId: idParam }).populate('user', 'name email');
    }

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found.',
      });
    }

    const isOwner = order.user && order.user._id.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You are not authorized to view this order.',
      });
    }

    res.status(200).json({
      success: true,
      order,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get all customer orders (Admin only)
 * @route   GET /api/orders
 * @access  Private/Admin
 */
const getAllOrders = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.status && ['Pending', 'Processing', 'Delivered'].includes(req.query.status)) {
      filter.orderStatus = req.query.status;
    }

    const orders = await Order.find(filter)
      .populate('user', 'name email')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: orders.length,
      orders,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update order status (Admin only)
 * @route   PUT /api/orders/:id/status
 * @access  Private/Admin
 */
const updateOrderStatus = async (req, res, next) => {
  try {
    const { orderStatus } = req.body;
    const allowedStatuses = ['Pending', 'Processing', 'Delivered'];

    if (!orderStatus || !allowedStatuses.includes(orderStatus)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Allowed values: ${allowedStatuses.join(', ')}.`,
      });
    }

    const idParam = req.params.id;
    let order = null;

    if (mongoose.Types.ObjectId.isValid(idParam)) {
      order = await Order.findById(idParam);
    }
    if (!order) {
      order = await Order.findOne({ orderId: idParam });
    }

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found.',
      });
    }

    order.orderStatus = orderStatus;
    const updatedOrder = await order.save();
    await updatedOrder.populate('user', 'name email');

    res.status(200).json({
      success: true,
      message: `Order status updated to ${orderStatus}.`,
      order: updatedOrder,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createOrder,
  getMyOrders,
  getOrderById,
  getAllOrders,
  updateOrderStatus,
};
