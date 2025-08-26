const express = require('express');
const Blog = require('../models/Blog');
const { authenticate, authorize } = require('../middleware/auth');
const { body, validationResult } = require('express-validator');

const router = express.Router();

// Validation middleware for blog creation/update
const validateBlog = [
  body('title')
    .isLength({ min: 1, max: 200 })
    .withMessage('Title must be between 1 and 200 characters')
    .trim(),
  
  body('excerpt')
    .isLength({ min: 1, max: 500 })
    .withMessage('Excerpt must be between 1 and 500 characters')
    .trim(),
  
  body('content')
    .isLength({ min: 1 })
    .withMessage('Content is required'),
  
  body('category')
    .isIn(['Tutorial', 'Comparison', 'Guide', 'News', 'Review', 'Tips'])
    .withMessage('Category must be one of: Tutorial, Comparison, Guide, News, Review, Tips'),
  
  body('tags')
    .optional()
    .isArray()
    .withMessage('Tags must be an array'),
  
  body('readTime')
    .matches(/^\d+\s(min|mins|minute|minutes)$/)
    .withMessage('Read time must be in format "X min" or "X mins"'),
  
  body('image')
    .isURL()
    .withMessage('Image must be a valid URL'),
  
  body('color')
    .optional()
    .isIn(['blue', 'green', 'red', 'yellow', 'purple', 'orange', 'pink', 'gray'])
    .withMessage('Color must be one of: blue, green, red, yellow, purple, orange, pink, gray'),
  
  body('metaTitle')
    .optional()
    .isLength({ max: 60 })
    .withMessage('Meta title cannot exceed 60 characters')
    .trim(),
  
  body('metaDescription')
    .optional()
    .isLength({ max: 160 })
    .withMessage('Meta description cannot exceed 160 characters')
    .trim(),
  
  body('status')
    .optional()
    .isIn(['draft', 'published', 'archived'])
    .withMessage('Status must be one of: draft, published, archived'),
  
  body('isFeatured')
    .optional()
    .isBoolean()
    .withMessage('isFeatured must be a boolean'),
  
  body('allowComments')
    .optional()
    .isBoolean()
    .withMessage('allowComments must be a boolean'),
  
  (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        message: 'Please check your input data',
        details: errors.array().map(error => ({
          field: error.path,
          message: error.msg,
          value: error.value
        }))
      });
    }
    next();
  }
];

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

// @route   GET /api/blog/:id
// @desc    Get single blog by ID
// @access  Public
router.get('/:id', async (req, res) => {
  try {
    const blog = await Blog.findById(req.params.id)
      .populate('author', 'firstName lastName username')
      .populate({
        path: 'comments',
        populate: {
          path: 'author',
          select: 'firstName lastName username'
        }
      });

    if (!blog) {
      return res.status(404).json({
        error: 'Blog not found',
        message: 'The requested blog post does not exist'
      });
    }

    // Only show published blogs to public, unless user is admin
    if (blog.status !== 'published') {
      return res.status(404).json({
        error: 'Blog not found',
        message: 'The requested blog post does not exist'
      });
    }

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
router.post('/', authenticate, authorize('admin'), validateBlog, async (req, res) => {
  try {
    const {
      title,
      excerpt,
      content,
      category,
      tags,
      readTime,
      image,
      color,
      metaTitle,
      metaDescription,
      metaImage,
      status,
      isFeatured,
      allowComments
    } = req.body;

    // Check if title already exists
    const existingBlog = await Blog.findOne({ title });
    if (existingBlog) {
      return res.status(409).json({
        error: 'Blog title already exists',
        message: 'A blog with this title already exists'
      });
    }

    // Create new blog
    const blog = new Blog({
      title,
      excerpt,
      content,
      category,
      tags: tags || [],
      readTime,
      image,
      color: color || 'blue',
      metaTitle: metaTitle || title,
      metaDescription: metaDescription || excerpt,
      metaImage: metaImage || '📝',
      author: req.user._id,
      status: status || 'draft',
      isFeatured: isFeatured || false,
      allowComments: allowComments !== false // Default to true
    });

    await blog.save();

    // Populate author info
    await blog.populate('author', 'firstName lastName username');

    res.status(201).json({
      success: true,
      message: 'Blog created successfully',
      data: {
        blog
      }
    });
  } catch (error) {
    console.error('Create blog error:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: 'Failed to create blog'
    });
  }
});

// @route   PUT /api/blog/:id
// @desc    Update blog
// @access  Private/Admin
router.put('/:id', authenticate, authorize('admin'), validateBlog, async (req, res) => {
  try {
    const {
      title,
      excerpt,
      content,
      category,
      tags,
      readTime,
      image,
      color,
      metaTitle,
      metaDescription,
      metaImage,
      status,
      isFeatured,
      allowComments
    } = req.body;

    // Check if title already exists (excluding current blog)
    if (title) {
      const existingBlog = await Blog.findOne({ 
        title, 
        _id: { $ne: req.params.id } 
      });
      if (existingBlog) {
        return res.status(409).json({
          error: 'Blog title already exists',
          message: 'A blog with this title already exists'
        });
      }
    }

    // Update blog
    const updateData = {
      title,
      excerpt,
      content,
      category,
      tags: tags || [],
      readTime,
      image,
      color,
      metaTitle: metaTitle || title,
      metaDescription: metaDescription || excerpt,
      metaImage,
      status,
      isFeatured,
      allowComments
    };

    const blog = await Blog.findByIdAndUpdate(
      req.params.id,
      updateData,
      { new: true, runValidators: true }
    ).populate('author', 'firstName lastName username');

    if (!blog) {
      return res.status(404).json({
        error: 'Blog not found',
        message: 'The requested blog post does not exist'
      });
    }

    res.json({
      success: true,
      message: 'Blog updated successfully',
      data: {
        blog
      }
    });
  } catch (error) {
    console.error('Update blog error:', error);
    if (error.name === 'CastError') {
      return res.status(400).json({
        error: 'Invalid blog ID',
        message: 'The provided blog ID is not valid'
      });
    }
    res.status(500).json({
      error: 'Internal server error',
      message: 'Failed to update blog'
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

// @route   PUT /api/blog/:id/like
// @desc    Toggle like on blog
// @access  Public
router.put('/:id/like', async (req, res) => {
  try {
    const blog = await Blog.findById(req.params.id);

    if (!blog) {
      return res.status(404).json({
        error: 'Blog not found',
        message: 'The requested blog post does not exist'
      });
    }

    if (blog.status !== 'published') {
      return res.status(404).json({
        error: 'Blog not found',
        message: 'The requested blog post does not exist'
      });
    }

    // Increment likes
    blog.likes += 1;
    await blog.save();

    res.json({
      success: true,
      message: 'Blog liked successfully',
      data: {
        likes: blog.likes
      }
    });
  } catch (error) {
    console.error('Like blog error:', error);
    if (error.name === 'CastError') {
      return res.status(400).json({
        error: 'Invalid blog ID',
        message: 'The provided blog ID is not valid'
      });
    }
    res.status(500).json({
      error: 'Internal server error',
      message: 'Failed to like blog'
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

module.exports = router;