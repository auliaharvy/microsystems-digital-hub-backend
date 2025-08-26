# 📝 Blog API Testing Guide

## 🚀 Quick Start

### 1. Import Postman Collection
1. Open Postman
2. Click **Import** 
3. Import `postman-collection.json`
4. Collection "Easy Tax - Complete API Collection" will appear

### 2. Setup Environment
- Base URL is set to `http://localhost:5000`
- All variables are automatically managed by the collection

## 🔄 Testing Flow

### Step 1: Authentication Setup
1. **Register Admin User** - Create admin account
2. **Update User Role** - Manually set role to 'admin' in database OR use the "Update User Role" endpoint
3. **Login Admin** - Get admin access token
4. **Register User** - Create regular user account  
5. **Login User** - Get user access token

### Step 2: Blog CRUD Testing

#### 📖 Public Routes (No Auth Required)
- **Get All Published Blogs** - View published blogs with pagination
- **Get Single Blog** - View specific blog (increments views)
- **Get Blogs by Category** - Filter by category
- **Get Featured Blogs** - Get featured posts only
- **Like Blog Post** - Like a blog (increments likes)

#### 🔐 Admin Routes (Admin Auth Required)
- **Create Blog Post** - Create published blog
- **Create Draft Blog Post** - Create draft blog
- **Update Blog Post** - Modify existing blog
- **Delete Blog Post** - Remove blog
- **Get All Blogs (Admin View)** - View all blogs including drafts

## 📊 Sample Data

### Blog Categories
- Tutorial
- Comparison  
- Guide
- News
- Review
- Tips

### Blog Colors
- blue, green, red, yellow, purple, orange, pink, gray

### Blog Status
- draft (not visible to public)
- published (visible to public)
- archived (hidden from public)

## 🎯 Testing Scenarios

### Scenario 1: Complete Blog Lifecycle
1. **Login Admin** → Get admin token
2. **Create Blog Post** → Create published blog
3. **Get All Published Blogs** → Verify blog appears
4. **Get Single Blog** → View blog details
5. **Update Blog Post** → Modify content
6. **Like Blog Post** → Test engagement
7. **Delete Blog Post** → Remove blog

### Scenario 2: Draft Management
1. **Login Admin** → Get admin token
2. **Create Draft Blog Post** → Create draft
3. **Get All Blogs (Admin View)** → See draft in admin view
4. **Get All Published Blogs** → Verify draft not visible to public
5. **Update Blog Post** → Change status to published
6. **Get All Published Blogs** → Verify now visible

### Scenario 3: Public Access
1. **Get All Published Blogs** → Browse without auth
2. **Get Featured Blogs** → View featured content
3. **Get Blogs by Category** → Filter by category
4. **Like Blog Post** → Engage without auth

### Scenario 4: Permission Testing
1. **Login User** (regular user) → Get user token
2. **Try Create Blog Post** → Should fail (403 Forbidden)
3. **Try Update Blog Post** → Should fail (403 Forbidden)
4. **Try Delete Blog Post** → Should fail (403 Forbidden)

## 🔍 Query Parameters

### Get All Published Blogs
- `page` - Page number (default: 1)
- `limit` - Items per page (default: 10)
- `search` - Search in title, excerpt, content
- `category` - Filter by category
- `tags` - Filter by tags (can be array)
- `featured` - Filter featured posts (true/false)

### Get All Blogs (Admin View)
- `page` - Page number (default: 1)
- `limit` - Items per page (default: 10)
- `search` - Search in title, excerpt
- `status` - Filter by status (draft, published, archived)
- `category` - Filter by category
- `author` - Filter by author ID

### Get Blogs by Category
- `page` - Page number (default: 1)
- `limit` - Items per page (default: 10)

### Get Featured Blogs
- `limit` - Number of posts to return (default: 5)

## 🛡️ Security Features

### Role-Based Access Control
- **Public Routes**: No authentication required
- **User Routes**: Requires valid access token
- **Admin Routes**: Requires admin role + valid access token

### Input Validation
- Title: 1-200 characters, unique
- Excerpt: 1-500 characters
- Content: Required, no length limit
- Category: Must be valid enum value
- Tags: Optional array of strings
- Read Time: Must match format "X min" or "X mins"
- Image: Must be valid URL
- Color: Must be valid enum value
- Meta fields: Length restrictions

### Data Protection
- Only published blogs visible to public
- Drafts only visible to admins
- View counting on blog access
- Like counting without user tracking

## 🐛 Common Issues & Solutions

### 403 Forbidden on Admin Routes
- **Issue**: Regular user trying to access admin routes
- **Solution**: Use admin access token (`{{adminAccessToken}}`)

### 404 Blog Not Found
- **Issue**: Trying to access draft blog as public user
- **Solution**: Either publish the blog or use admin token

### 409 Title Already Exists
- **Issue**: Creating blog with duplicate title
- **Solution**: Use unique title for each blog

### 400 Validation Error
- **Issue**: Invalid data in request body
- **Solution**: Check validation rules and fix data format

## 📈 Response Examples

### Successful Blog Creation
```json
{
  "success": true,
  "message": "Blog created successfully",
  "data": {
    "blog": {
      "_id": "...",
      "title": "Getting Started with Node.js",
      "slug": "getting-started-with-nodejs",
      "excerpt": "Learn Node.js basics...",
      "category": "Tutorial",
      "status": "published",
      "author": {...},
      "createdAt": "2024-01-01T00:00:00.000Z",
      "views": 0,
      "likes": 0
    }
  }
}
```

### Blog List Response
```json
{
  "success": true,
  "data": {
    "blogs": [...],
    "pagination": {
      "page": 1,
      "limit": 10,
      "total": 25,
      "pages": 3
    }
  }
}
```

## 🎉 Happy Testing!

This collection provides comprehensive testing for all blog API endpoints. Use the automated token management and follow the testing scenarios for best results! 🚀