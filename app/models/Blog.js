const mongoose = require('mongoose');
const slugify = require('../lib/utils/slugify');

const blogSchema = new mongoose.Schema({
  title: {
    type: String,
    unique: true,
    required: [true, 'Title is required'],
    trim: true,
    maxlength: [200, 'Title cannot exceed 200 characters']
  },
  excerpt: {
    type: String,
    required: [true, 'Excerpt is required'],
    trim: true,
    maxlength: [500, 'Excerpt cannot exceed 500 characters']
  },
  content: {
    type: String,
    required: [true, 'Content is required']
  },
  category: {
    type: String,
    required: [true, 'Category is required'],
    trim: true,
    enum: {
      values: ['Tutorial', 'Comparison', 'Guide', 'News', 'Review', 'Tips'],
      message: '{VALUE} is not a valid category'
    }
  },
  tags: [{
    type: String,
    trim: true,
    maxlength: [30, 'Tag cannot exceed 30 characters']
  }],
  readTime: {
    type: String,
    required: [true, 'Read time is required'],
    match: [/^\d+\s(min|mins|minute|minutes)$/, 'Read time must be in format "X min" or "X mins"']
  },
  image: {
    type: String,
    required: [true, 'Image is required'],
  },
  color: {
    type: String,
    enum: {
      values: ['blue', 'green', 'red', 'yellow', 'purple', 'orange', 'pink', 'gray'],
      message: '{VALUE} is not a valid color'
    },
    default: 'blue'
  },
  // SEO Meta fields
  metaTitle: {
    type: String,
    trim: true,
    maxlength: [60, 'Meta title cannot exceed 60 characters']
  },
  metaDescription: {
    type: String,
    trim: true,
    maxlength: [160, 'Meta description cannot exceed 160 characters']
  },
  metaImage: {
    type: String,
    default: '📝'
  },
  // Author information
  author: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Author is required']
  },
  // Publishing status
  status: {
    type: String,
    enum: {
      values: ['draft', 'published', 'archived'],
      message: '{VALUE} is not a valid status'
    },
    default: 'draft'
  },
  publishedAt: {
    type: Date
  },
  // Engagement metrics
  views: {
    type: Number,
    default: 0,
    min: [0, 'Views cannot be negative']
  },
  likes: {
    type: Number,
    default: 0,
    min: [0, 'Likes cannot be negative']
  },
  // Comments reference
  comments: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Comment'
  }],
  // Featured post
  isFeatured: {
    type: Boolean,
    default: false
  },
  // Allow comments
  allowComments: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for better query performance
blogSchema.index({ category: 1, status: 1 });
blogSchema.index({ tags: 1 });
blogSchema.index({ publishedAt: -1 });
blogSchema.index({ author: 1 });
blogSchema.index({ title: 'text', excerpt: 'text', content: 'text' });

// Virtual for formatted date
blogSchema.virtual('formattedDate').get(function() {
  if (this.publishedAt) {
    return this.publishedAt.toLocaleDateString('id-ID', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  }
  return this.createdAt.toLocaleDateString('id-ID', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
});
// Virtual for formatted date
blogSchema.virtual('slug').get(function() {
    return slugify(this.title)
});

// Virtual for comment count
blogSchema.virtual('commentCount').get(function() {
  return this.comments ? this.comments.length : 0;
});

// Pre-save middleware to auto-generate slug from title
blogSchema.pre('save', function(next) {
  // Set publishedAt when status changes to published
  if (this.isModified('status') && this.status === 'published' && !this.publishedAt) {
    this.publishedAt = new Date();
  }
  
  next();
});

// Static method to find published posts
blogSchema.statics.findPublished = function() {
  return this.find({ status: 'published' })
    .populate('author', 'firstName lastName username')
    .sort({ publishedAt: -1 });
};

// Instance method to increment views
blogSchema.methods.incrementViews = function() {
  this.views += 1;
  return this.save();
};

module.exports = mongoose.model('Blog', blogSchema);