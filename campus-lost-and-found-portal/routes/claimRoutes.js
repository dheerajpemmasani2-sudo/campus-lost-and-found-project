const express = require("express");
const Claim = require("../models/Claim");
const Item = require("../models/Item");
const { protect, adminOnly } = require("../middleware/auth");

const router = express.Router();

router.post("/:itemId", protect, async (req, res) => {
  try {
    const item = await Item.findById(req.params.itemId);
    if (!item) return res.status(404).json({ message: "Item not found." });
    if (String(item.postedBy) === String(req.user._id)) {
      return res.status(400).json({ message: "You cannot claim your own post." });
    }
    if (item.status !== "open") return res.status(400).json({ message: "This item is not open for claims." });
    const existing = await Claim.findOne({ item: item._id, claimant: req.user._id, status: "pending" });
    if (existing) return res.status(409).json({ message: "You already submitted a pending claim." });
    if (!req.body.message) return res.status(400).json({ message: "Please explain why this item belongs to you." });
    const claim = await Claim.create({ item: item._id, claimant: req.user._id, message: req.body.message });
    res.status(201).json({ message: "Claim submitted.", claim });
  } catch (error) {
    res.status(500).json({ message: "Could not submit claim." });
  }
});

router.get("/mine", protect, async (req, res) => {
  const claims = await Claim.find({ claimant: req.user._id })
    .populate("item").sort({ createdAt: -1 });
  res.json(claims);
});

router.get("/admin/all", protect, adminOnly, async (req, res) => {
  const claims = await Claim.find().populate("item").populate("claimant", "name email").sort({ createdAt: -1 });
  res.json(claims);
});

router.patch("/:id/review", protect, adminOnly, async (req, res) => {
  try {
    const { status } = req.body;
    if (!["approved", "rejected"].includes(status)) {
      return res.status(400).json({ message: "Status must be approved or rejected." });
    }
    const claim = await Claim.findById(req.params.id);
    if (!claim) return res.status(404).json({ message: "Claim not found." });
    claim.status = status;
    await claim.save();
    if (status === "approved") {
      await Item.findByIdAndUpdate(claim.item, { status: "claimed" });
      await Claim.updateMany(
        { item: claim.item, _id: { $ne: claim._id }, status: "pending" },
        { status: "rejected" }
      );
    }
    res.json({ message: `Claim ${status}.`, claim });
  } catch (error) {
    res.status(500).json({ message: "Could not review claim." });
  }
});

module.exports = router;
