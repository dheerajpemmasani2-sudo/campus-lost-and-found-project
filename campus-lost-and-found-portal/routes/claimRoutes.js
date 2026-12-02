
const express = require("express");
const Claim = require("../models/Claim");
const Item = require("../models/Item");
const { protect } = require("../middleware/auth");

const router = express.Router();

// Student submits a claim
router.post("/:itemId", protect, async (req, res) => {
  try {
    const item = await Item.findById(req.params.itemId);

    if (!item) return res.status(404).json({ message: "Item not found." });

    if (String(item.postedBy) === String(req.user._id)) {
      return res.status(400).json({ message: "You cannot claim your own post." });
    }

    if (item.status !== "open") {
      return res.status(400).json({ message: "This item is not open for claims." });
    }

    if (!req.body.message || !req.body.message.trim()) {
      return res.status(400).json({ message: "Please explain why this item belongs to you." });
    }

    const existing = await Claim.findOne({
      item: item._id,
      claimant: req.user._id,
      status: "pending"
    });

    if (existing) {
      return res.status(409).json({ message: "You already submitted a pending claim." });
    }

    const claim = await Claim.create({
      item: item._id,
      claimant: req.user._id,
      message: req.body.message
    });

    res.status(201).json({ message: "Claim submitted.", claim });
  } catch (error) {
    res.status(500).json({ message: "Could not submit claim." });
  }
});

// Student views claims they submitted
router.get("/mine", protect, async (req, res) => {
  try {
    const claims = await Claim.find({ claimant: req.user._id })
      .populate("item")
      .sort({ createdAt: -1 });

    res.json(claims);
  } catch (error) {
    res.status(500).json({ message: "Could not load your claims." });
  }
});

// Reporter views claims received for their own items
router.get("/received", protect, async (req, res) => {
  try {
    const items = await Item.find({ postedBy: req.user._id }).select("_id");
    const itemIds = items.map(item => item._id);

    const claims = await Claim.find({ item: { $in: itemIds } })
      .populate("item")
      .populate("claimant", "name email")
      .sort({ createdAt: -1 });

    res.json(claims);
  } catch (error) {
    res.status(500).json({ message: "Could not load received claims." });
  }
});

// Only the original item reporter can approve or reject
router.patch("/:id/review", protect, async (req, res) => {
  try {
    const { status } = req.body;

    if (!["approved", "rejected"].includes(status)) {
      return res.status(400).json({ message: "Status must be approved or rejected." });
    }

    const claim = await Claim.findById(req.params.id);

    if (!claim) {
      return res.status(404).json({ message: "Claim not found." });
    }

    const item = await Item.findById(claim.item);

    if (!item) {
      return res.status(404).json({ message: "Item not found." });
    }

    if (String(item.postedBy) !== String(req.user._id)) {
      return res.status(403).json({ message: "Only the original reporter can review this claim." });
    }

    if (String(claim.claimant) === String(req.user._id)) {
      return res.status(403).json({ message: "You cannot review your own claim." });
    }

    if (claim.status !== "pending") {
      return res.status(400).json({ message: "This claim has already been reviewed." });
    }

    claim.status = status;
    await claim.save();

    if (status === "approved") {
      await Item.findByIdAndUpdate(item._id, { status: "claimed" });

      await Claim.updateMany(
        { item: item._id, _id: { $ne: claim._id }, status: "pending" },
        { status: "rejected" }
      );
    }

    res.json({ message: `Claim ${status}.`, claim });
  } catch (error) {
    res.status(500).json({ message: "Could not review claim." });
  }
});

module.exports = router;
