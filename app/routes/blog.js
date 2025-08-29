const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs').promises;
const Blog = require('../models/Blog'); // Adjust path as needed
const { authenticate, authorize } = require('../middleware/auth');
const { body, validationResult } = require('express-validator');

const router = express.Router();

// Configure multer for image uploads
const storage = multer.diskStorage({
  destination: async (req, file, cb) => {
    const uploadPath = path.join(__dirname, '../uploads/blog-images');
    try {
      await fs.mkdir(uploadPath, { recursive: true });
      cb(null, uploadPath);
    } catch (error) {
      cb(error);
    }
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const extension = path.extname(file.originalname);
    cb(null, `blog-${uniqueSuffix}${extension}`);
  }
});

const fileFilter = (req, file, cb) => {
  // Accept only image files
  if (file.mimetype.startsWith('image/')) {
    cb(null, true);
  } else {
    cb(new Error('Only image files are allowed!'), false);
  }
};

const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
  }
});

// Validation middleware for blog data
// const validateBlog = [
//   body('title')
//     .trim()
//     .isLength({ min: 1, max: 200 })
//     .withMessage('Title must be between 1 and 200 characters'),

//   body('excerpt')
//     .trim()
//     .isLength({ min: 1, max: 500 })
//     .withMessage('Excerpt must be between 1 and 500 characters'),

//   body.('content')
//     .isLength({ min: 50, max: 50000 })
//     .withMessage('Content must be between 50 and 50,000 characters'),

//   body('category')
//     .isIn(['Tutorial', 'Comparison', 'Guide', 'News', 'Review', 'Tips'])
//     .withMessage('Invalid category'),
  
//   body('tags')
//     .optional()
//     .isArray()
//     .withMessage('Tags must be an array'),
    
//   body('readTime')
//     .matches(/^\d+\s(min|mins|minute|minutes)$/)
//     .withMessage('Read time must be in format "X min" or "X mins"'),
  
//   body('color')
//     .optional()
//     .isIn(['blue', 'green', 'red', 'yellow', 'purple', 'orange', 'pink', 'gray'])
//     .withMessage('Invalid color'),

//   body('metaTitle')
//     .optional()
//     .isLength({ max: 60 })
//     .withMessage('Meta title cannot exceed 60 characters'),

//   body('metaDescription')
//     .optional()
//     .isLength({ max: 160 })
//     .withMessage('Meta description cannot exceed 160 characters'),

//   body('status')
//     .optional()
//     .isIn(['draft', 'published', 'archived'])
//     .withMessage('Invalid status'),
  
//   body('isFeatured')
//     .optional()
//     .isBoolean()
//     .withMessage('isFeatured must be a boolean'),
// ];

// Helper function to calculate estimated read time
const calculateReadTime = (content) => {
  // Remove HTML tags and count words
  const textContent = content.replace(/<[^>]*>/g, '');
  const words = textContent.trim().split(/\s+/).length;
  const wordsPerMinute = 200; // Average reading speed
  const minutes = Math.ceil(words / wordsPerMinute);
  
  return `${minutes}}`;
};

// @route   GET /api/blog
// @desc    Get all published blogs with pagination
// @access  Public
router.get('/', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    // Build query for published blogs only
    const query = { status: 'published' };
    
    // Add search functionality
    if (req.query.search) {
      query.$or = [
        { title: { $regex: req.query.search, $options: 'i' } },
        { excerpt: { $regex: req.query.search, $options: 'i' } },
        { content: { $regex: req.query.search, $options: 'i' } }
      ];
    }
    
    // Filter by category
    if (req.query.category) {
      query.category = req.query.category;
    }
    
    // Filter by tags
    if (req.query.tags) {
      const tags = Array.isArray(req.query.tags) ? req.query.tags : [req.query.tags];
      query.tags = { $in: tags };
    }
    
    // Filter featured posts
    if (req.query.featured === 'true') {
      query.isFeatured = true;
    }

    // Get blogs with pagination
    const blogs = await Blog.find(query)
      .populate('author', 'firstName lastName username')
      .sort({ publishedAt: -1, createdAt: -1 })
      .limit(limit)
      .skip(skip)
      .select('-content'); // Exclude full content for list view
      
      // Get total count
      const total = await Blog.countDocuments(query);

      res.json({
        success: true,
      data: {
        blogs,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit)
        }
      }
    });
  } catch (error) {
    console.error('Get blogs error:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: 'Failed to get blogs'
    });
  }
});

// @route   GET /api/blog/admin
// @desc    Get all blogs for admin (including drafts)
// @access  Private/Admin
router.get('/admin', authenticate, authorize('admin'), async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;
    
    // Build query
    const query = {};
    
    if (req.query.search) {
      query.$or = [
        { title: { $regex: req.query.search, $options: 'i' } },
        { excerpt: { $regex: req.query.search, $options: 'i' } }
      ];
    }
    
    if (req.query.status) {
      query.status = req.query.status;
    }
    
    if (req.query.category) {
      query.category = req.query.category;
    }
    
    if (req.query.author) {
      query.author = req.query.author;
    }
    
    // Get blogs with pagination
    const blogs = await Blog.find(query)
    .populate('author', 'firstName lastName username')
    .sort({ createdAt: -1 })
    .limit(limit)
    .skip(skip);
    
    // Get total count
    const total = await Blog.countDocuments(query);
    
    res.json({
      success: true,
      data: {
        blogs,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit)
        }
      }
    });
  } catch (error) {
    console.error('Get admin blogs error:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: 'Failed to get blogs'
    });
  }
});

// @route   GET /api/blog/featured
// @desc    Get featured blogs
// @access  Public
router.get('/featured', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 5;

    const blogs = await Blog.find({ 
      status: 'published',
      isFeatured: true
    })
      .populate('author', 'firstName lastName username')
      .sort({ publishedAt: -1, createdAt: -1 })
      .limit(limit)
      .select('-content');

    res.json({
      success: true,
      data: {
        blogs
      }
    });
  } catch (error) {
    console.error('Get featured blogs error:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: 'Failed to get featured blogs'
    });
  }
});

// @route   GET /api/blog/:id
// @desc    Get single blog by ID
// @access  Public
router.get('/:id', async (req, res) => {
  try {
    const blog = await Blog.findById(req.params.id)
    .populate('author', 'firstName lastName username');
    
    if (!blog) {
      return res.status(404).json({
        error: 'Blog not found',
        message: 'The requested blog post does not exist'
      });
    }
    
    // return res.json({blog: blog})
    
    // Increment views
    await blog.incrementViews();

    res.json({
      success: true,
      data: {
        blog
      }
    });
  } catch (error) {
    console.error('Get blog error:', error);
    if (error.name === 'CastError') {
      return res.status(400).json({
        error: 'Invalid blog ID',
        message: 'The provided blog ID is not valid'
      });
    }
    res.status(500).json({
      error: 'Internal server error',
      message: 'Failed to get blog'
    });
  }
});

// @route   POST /api/blog
// @desc    Create new blog
// @access  Private/Admin
router.post('/', authenticate, authorize('admin'), upload.single('image'), async (req, res) => {
  try {
    // Parse the JSON data from the form
    let blogData;
    try {
      blogData = JSON.parse(req.body.blogData);
    } catch (error) {
      return res.status(400).json({ 
        message: 'Invalid JSON data in blogData field',
        error: error.message 
      });
    }

    // Validate required fields
    const requiredFields = ['title', 'excerpt', 'content', 'category'];
    const missingFields = requiredFields.filter(field => !blogData[field]);
    
    if (missingFields.length > 0) {
      return res.status(400).json({ 
        message: `Missing required fields: ${missingFields.join(', ')}` 
      });
    }

    // Check if image was uploaded
    if (!req.file) {
      return res.status(400).json({ message: 'Blog image is required' });
    }

    // Validate content length (strip HTML tags for accurate count)
    const textContent = blogData.content.replace(/<[^>]*>/g, '').trim();
    if (textContent.length < 50) {
      return res.status(400).json({ 
        message: 'Content must be at least 50 characters long' 
      });
    }

    // Check if title already exists
    const existingBlog = await Blog.findOne({ 
      title: { $regex: new RegExp(`^${blogData.title}$`, 'i') }
    });
    
    if (existingBlog) {
      return res.status(400).json({ 
        message: 'A blog post with this title already exists' 
      });
    }

    // Process tags - ensure they're properly formatted and limited
    let processedTags = [];
    if (blogData.tags && Array.isArray(blogData.tags)) {
      processedTags = blogData.tags
        .filter(tag => tag && typeof tag === 'string')
        .map(tag => tag.trim())
        .filter(tag => tag.length > 0 && tag.length <= 30)
        .slice(0, 10); // Limit to 10 tags
    }

    // Auto-calculate read time if not provided or invalid
    let readTime = blogData.readTime;
    if (!readTime) {
      readTime = calculateReadTime(blogData.content);
    }

    // Prepare blog data for database
    const blogPostData = {
      title: blogData.title.trim(),
      excerpt: blogData.excerpt.trim(),
      content: blogData.content,
      category: blogData.category,
      tags: processedTags,
      readTime: readTime,
      image: `/uploads/blog-images/${req.file.filename}`, // Store relative path
      color: blogData.color || 'blue',
      metaTitle: blogData.metaTitle?.trim() || blogData.title.trim(),
      metaDescription: blogData.metaDescription?.trim() || blogData.excerpt.trim(),
      author: req.user.id, // From authentication middleware
      status: blogData.status || 'draft',
      isFeatured: Boolean(blogData.isFeatured),
    };

    // Set publishedAt if status is published
    if (blogPostData.status === 'published') {
      blogPostData.publishedAt = new Date();
    }

    // Create new blog post
    const newBlog = new Blog(blogPostData);
    const savedBlog = await newBlog.save();

    // Populate author info for response
    const populatedBlog = await Blog.findById(savedBlog._id)
      .populate('author', 'firstName lastName username email')
      .exec();

    res.status(201).json({
      message: 'Blog post created successfully',
      data: {
        blog: populatedBlog,
      }
    });

  } catch (error) {
    console.error('Error creating blog post:', error);

    // Clean up uploaded file if database operation failed
    if (req.file) {
      try {
        await fs.unlink(req.file.path);
      } catch (unlinkError) {
        console.error('Error deleting uploaded file:', unlinkError);
      }
    }

    // Handle specific MongoDB errors
    if (error.name === 'ValidationError') {
      const validationErrors = Object.values(error.errors).map(err => ({
        field: err.path,
        message: err.message
      }));
      
      return res.status(400).json({
        message: 'Validation error',
        errors: validationErrors
      });
    }

    if (error.code === 11000) {
      return res.status(400).json({
        message: 'A blog post with this title already exists'
      });
    }

    res.status(500).json({
      message: 'Internal server error',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// @route   DELETE /api/blog/:id
// @desc    Delete blog
// @access  Private/Admin
router.delete('/:id', authenticate, authorize('admin'), async (req, res) => {
  try {
    const blog = await Blog.findByIdAndDelete(req.params.id);

    if (!blog) {
      return res.status(404).json({
        error: 'Blog not found',
        message: 'The requested blog post does not exist'
      });
    }

    res.json({
      success: true,
      message: 'Blog deleted successfully'
    });
  } catch (error) {
    console.error('Delete blog error:', error);
    if (error.name === 'CastError') {
      return res.status(400).json({
        error: 'Invalid blog ID',
        message: 'The provided blog ID is not valid'
      });
    }
    res.status(500).json({
      error: 'Internal server error',
      message: 'Failed to delete blog'
    });
  }
});

// @route   GET /api/blog/category/:category
// @desc    Get blogs by category
// @access  Public
router.get('/category/:category', async (req, res) => {
  try {
    const { category } = req.params;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const validCategories = ['Tutorial', 'Comparison', 'Guide', 'News', 'Review', 'Tips'];
    if (!validCategories.includes(category)) {
      return res.status(400).json({
        error: 'Invalid category',
        message: 'Category must be one of: ' + validCategories.join(', ')
      });
    }

    const query = { 
      status: 'published',
      category: category
    };

    const blogs = await Blog.find(query)
      .populate('author', 'firstName lastName username')
      .sort({ publishedAt: -1, createdAt: -1 })
      .limit(limit)
      .skip(skip)
      .select('-content');

    const total = await Blog.countDocuments(query);

    res.json({
      success: true,
      data: {
        blogs,
        category,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit)
        }
      }
    });
  } catch (error) {
    console.error('Get blogs by category error:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: 'Failed to get blogs by category'
    });
  }
});


// Serve static files for uploaded images
router.use('/uploads', express.static(path.join(__dirname, '../uploads')));

module.exports = router;