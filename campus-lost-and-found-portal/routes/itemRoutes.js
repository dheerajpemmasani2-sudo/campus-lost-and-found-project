const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const Item = require("../models/Item");
const { protect, adminOnly } = require("../middleware/auth");

const router = express.Router();
const uploadDir = path.join(__dirname, "..", "uploads");
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const safeName = file.originalname.replace(/[^a-zA-Z0-9.-]/g, "_");
    cb(null, `${Date.now()}-${safeName}`);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 3 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith("image/")) cb(null, true);
    else cb(new Error("Only image files are allowed."));
  }
});

router.get("/", async (req, res) => {
  try {
    const filter = {};
    if (["lost", "found"].includes(req.query.type)) filter.type = req.query.type;
    if (req.query.search) {
      filter.$or = [
        { title: { $regex: req.query.search, $options: "i" } },
        { description: { $regex: req.query.search, $options: "i" } },
        { location: { $regex: req.query.search, $options: "i" } },
        { category: { $regex: req.query.search, $options: "i" } }
      ];
    }
    const items = await Item.find(filter).populate("postedBy", "name").sort({ createdAt: -1 });
    res.json(items);
  } catch (error) {
    res.status(500).json({ message: "Could not load items." });
  }
});

router.post("/", protect, upload.single("image"), async (req, res) => {
  try {
    const { title, description, category, location, date, type } = req.body;
    if (!title || !description || !category || !location || !date || !["lost", "found"].includes(type)) {
      return res.status(400).json({ message: "Please complete all required item fields." });
    }
    const item = await Item.create({
      title, description, category, location, date, type,
      image: req.file ? `/uploads/${req.file.filename}` : "",
      postedBy: req.user._id
    });
    res.status(201).json({ message: "Item posted successfully.", item });
  } catch (error) {
    res.status(500).json({ message: error.message || "Could not post item." });
  }
});

router.get("/mine", protect, async (req, res) => {
  const items = await Item.find({ postedBy: req.user._id }).sort({ createdAt: -1 });
  res.json(items);
});

router.patch("/:id/status", protect, async (req, res) => {
  try {
    const item = await Item.findById(req.params.id);
    if (!item) return res.status(404).json({ message: "Item not found." });
    if (String(item.postedBy) !== String(req.user._id) && req.user.role !== "admin") {
      return res.status(403).json({ message: "You cannot update this item." });
    }
    if (!["open", "claimed", "closed"].includes(req.body.status)) {
      return res.status(400).json({ message: "Invalid status." });
    }
    item.status = req.body.status;
    await item.save();
    res.json({ message: "Item status updated.", item });
  } catch (error) {
    res.status(500).json({ message: "Could not update item." });
  }
});

router.delete("/:id", protect, async (req, res) => {
  try {
    const item = await Item.findById(req.params.id);
    if (!item) return res.status(404).json({ message: "Item not found." });
    if (String(item.postedBy) !== String(req.user._id) && req.user.role !== "admin") {
      return res.status(403).json({ message: "You cannot delete this item." });
    }
    await item.deleteOne();
    res.json({ message: "Item deleted." });
  } catch (error) {
    res.status(500).json({ message: "Could not delete item." });
  }
});

router.get("/admin/all", protect, adminOnly, async (req, res) => {
  const items = await Item.find().populate("postedBy", "name email").sort({ createdAt: -1 });
  res.json(items);
});

module.exports = router;
