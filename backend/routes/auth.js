import express from "express";
import jwt from "jsonwebtoken";
import User from "../models/User.js";

const router = express.Router();

// POST /api/auth/login
router.post("/login", async (req, res) => {
    try {
        const { username, password } = req.body;

        if (!username || !password)
            return res.status(400).json({ error: "Username and password are required." });

        const user = await User.findOne({ username: username.toLowerCase().trim() });
        if (!user) return res.status(401).json({ error: "Invalid credentials." });

        const valid = await user.comparePassword(password);
        if (!valid) return res.status(401).json({ error: "Invalid credentials." });

        const token = jwt.sign(
            { id: user._id, username: user.username, role: user.role, name: user.name, patientId: user.patientId },
            process.env.JWT_SECRET,
            { expiresIn: "8h" }
        );

        res.json({
            token,
            user: {
                username: user.username,
                role: user.role,
                name: user.name,
                patientId: user.patientId,
            },
        });
    } catch (err) {
        console.error("Login error:", err);
        res.status(500).json({ error: "Server error." });
    }
});

export default router;
