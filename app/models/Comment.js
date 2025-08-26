const mongoose = require('mongoose');

const commentSchema = new mongoose.Schema({
  content: {
    type: String,
    required: [true, 'Comment content is required'],
    trim: true,
    minlength: [1, 'Comment cannot be empty'],
    maxlength: [1000, 'Comment cannot exceed 1000 characters']
  },
  author: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Comment author is required']
  },
  blog: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Blog',
    required: [true, 'Blog reference is required']
  },
  // For nested comments (replies)
  parentComment: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Comment',
    default: null
  },
  replies: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Comment'
  }],
  // Comment status
  status: {
    type: String,
    enum: {
      values: ['pending', 'approved', 'rejected', 'spam'],
      message: '{VALUE} is not a valid comment status'
    },
    default: 'approved' // Change to 'pending' if you want moderation
  },
  // Engagement
  likes: {
    type: Number,
    default: 0,
    min: [0, 'Likes cannot be negative']
  },
  dislikes: {
    type: Number,
    default: 0,
    min: [0, 'Dislikes cannot be negative']
  },
  // Users who liked/disliked this comment
  likedBy: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  dislikedBy: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  // Moderation
  isEdited: {
    type: Boolean,
    default: false
  },
  editedAt: {
    type: Date
  },
  moderatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  moderatedAt: {
    type: Date
  },
  moderationReason: {
    type: String,
    trim: true,
    maxlength: [200, 'Moderation reason cannot exceed 200 characters']
  },
  // IP tracking (optional for spam prevention)
  ipAddress: {
    type: String,
    validate: {
      validator: function(v) {
        return !v || /^(?:[0-9]{1,3}\.){3}[0-9]{1,3}$|^([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}$/.test(v);
      },
      message: 'Invalid IP address format'
    }
  },
  userAgent: {
    type: String,
    trim: true
  },
  // Flag for inappropriate content
  reportCount: {
    type: Number,
    default: 0,
    min: [0, 'Report count cannot be negative']
  },
  reportedBy: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    reason: {
      type: String,
      enum: ['spam', 'harassment', 'inappropriate', 'offensive', 'other'],
      required: true
    },
    reportedAt: {
      type: Date,
      default: Date.now
    }
  }]
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for better query performance
commentSchema.index({ blog: 1, createdAt: -1 });
commentSchema.index({ author: 1 });
commentSchema.index({ parentComment: 1 });
commentSchema.index({ status: 1 });
commentSchema.index({ createdAt: -1 });

// Virtual for nested level (how deep the reply is)
commentSchema.virtual('level').get(function() {
  return this.parentComment ? 1 : 0; // Simple 2-level system
});

// Virtual for formatted date
commentSchema.virtual('formattedDate').get(function() {
  return this.createdAt.toLocaleDateString('id-ID', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
});

// Virtual for reply count
commentSchema.virtual('replyCount').get(function() {
  return this.replies ? this.replies.length : 0;
});

// Virtual for time since posted
commentSchema.virtual('timeAgo').get(function() {
  const now = new Date();
  const diff = now - this.createdAt;
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  if (minutes < 1) return 'Baru saja';
  if (minutes < 60) return `${minutes} menit yang lalu`;
  if (hours < 24) return `${hours} jam yang lalu`;
  if (days < 7) return `${days} hari yang lalu`;
  return this.formattedDate;
});

// Pre-save middleware
commentSchema.pre('save', function(next) {
  // Set edited timestamp when content is modified
  if (this.isModified('content') && !this.isNew) {
    this.isEdited = true;
    this.editedAt = new Date();
  }
  
  // Set moderation timestamp when status changes
  if (this.isModified('status') && this.status !== 'approved') {
    this.moderatedAt = new Date();
  }
  
  next();
});

// Post-save middleware to update blog's comment array
commentSchema.post('save', async function(doc) {
  try {
    // Add comment to blog's comments array
    await mongoose.model('Blog').findByIdAndUpdate(
      doc.blog,
      { $addToSet: { comments: doc._id } }
    );
    
    // If this is a reply, add it to parent comment's replies array
    if (doc.parentComment) {
      await mongoose.model('Comment').findByIdAndUpdate(
        doc.parentComment,
        { $addToSet: { replies: doc._id } }
      );
    }
  } catch (error) {
    console.error('Error updating blog/parent comment:', error);
  }
});

// Post-remove middleware to clean up references
commentSchema.post('remove', async function(doc) {
  try {
    // Remove comment from blog's comments array
    await mongoose.model('Blog').findByIdAndUpdate(
      doc.blog,
      { $pull: { comments: doc._id } }
    );
    
    // Remove from parent comment's replies array
    if (doc.parentComment) {
      await mongoose.model('Comment').findByIdAndUpdate(
        doc.parentComment,
        { $pull: { replies: doc._id } }
      );
    }
    
    // Remove all replies to this comment
    await mongoose.model('Comment').deleteMany({ parentComment: doc._id });
  } catch (error) {
    console.error('Error cleaning up comment references:', error);
  }
});

// Static method to find approved comments for a blog
commentSchema.statics.findApprovedForBlog = function(blogId) {
  return this.find({ 
    blog: blogId, 
    status: 'approved',
    parentComment: null // Only top-level comments
  })
  .populate('author', 'firstName lastName username')
  .populate({
    path: 'replies',
    match: { status: 'approved' },
    populate: {
      path: 'author',
      select: 'firstName lastName username'
    }
  })
  .sort({ createdAt: -1 });
};

// Static method to find comments by user
commentSchema.statics.findByUser = function(userId) {
  return this.find({ author: userId })
    .populate('blog', 'title slug')
    .sort({ createdAt: -1 });
};

// Instance method to like a comment
commentSchema.methods.toggleLike = async function(userId) {
  const userIndex = this.likedBy.indexOf(userId);
  const dislikeIndex = this.dislikedBy.indexOf(userId);
  
  // Remove from dislikes if exists
  if (dislikeIndex > -1) {
    this.dislikedBy.splice(dislikeIndex, 1);
    this.dislikes = Math.max(0, this.dislikes - 1);
  }
  
  // Toggle like
  if (userIndex > -1) {
    this.likedBy.splice(userIndex, 1);
    this.likes = Math.max(0, this.likes - 1);
  } else {
    this.likedBy.push(userId);
    this.likes += 1;
  }
  
  return this.save();
};

// Instance method to dislike a comment
commentSchema.methods.toggleDislike = async function(userId) {
  const userIndex = this.dislikedBy.indexOf(userId);
  const likeIndex = this.likedBy.indexOf(userId);
  
  // Remove from likes if exists
  if (likeIndex > -1) {
    this.likedBy.splice(likeIndex, 1);
    this.likes = Math.max(0, this.likes - 1);
  }
  
  // Toggle dislike
  if (userIndex > -1) {
    this.dislikedBy.splice(userIndex, 1);
    this.dislikes = Math.max(0, this.dislikes - 1);
  } else {
    this.dislikedBy.push(userId);
    this.dislikes += 1;
  }
  
  return this.save();
};

// Instance method to report a comment
commentSchema.methods.reportComment = function(userId, reason) {
  // Check if user already reported
  const existingReport = this.reportedBy.find(report => 
    report.user.toString() === userId.toString()
  );
  
  if (!existingReport) {
    this.reportedBy.push({
      user: userId,
      reason: reason
    });
    this.reportCount += 1;
  }
  
  return this.save();
};

module.exports = mongoose.model('Comment', commentSchema);