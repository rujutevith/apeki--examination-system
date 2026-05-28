const jwt = require('jsonwebtoken');

const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({ 
            success: false, 
            message: 'Access token required' 
        });
    }

    jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key', (err, user) => {
        if (err) {
            if (err.name === 'TokenExpiredError') {
                return res.status(403).json({ 
                    success: false, 
                    message: 'Token has expired' 
                });
            }
            return res.status(403).json({ 
                success: false, 
                message: 'Invalid token' 
            });
        }
        req.user = user;
        next();
    });
};

const authorizeRole = (...roles) => {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({ 
                success: false, 
                message: 'User not authenticated' 
            });
        }
        
        if (!roles.includes(req.user.role)) {
            return res.status(403).json({ 
                success: false, 
                message: `Access denied. Required role: ${roles.join(' or ')}` 
            });
        }
        next();
    };
};

const authorizeOwnership = (getResourceUserId) => {
    return async (req, res, next) => {
        try {
            const resourceUserId = await getResourceUserId(req);
            if (req.user.role === 'admin' || req.user.id === resourceUserId) {
                next();
            } else {
                res.status(403).json({ 
                    success: false, 
                    message: 'Access denied. You can only access your own resources.' 
                });
            }
        } catch (error) {
            res.status(500).json({ 
                success: false, 
                message: 'Error checking ownership' 
            });
        }
    };
};

module.exports = { authenticateToken, authorizeRole, authorizeOwnership };