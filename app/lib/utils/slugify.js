function slugify(str) {
  if (!str) return ''; // Handle empty or null input

  // Convert to lowercase and trim whitespace
  str = str.toLowerCase().trim();

  // Remove accents/diacritics
  str = str.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  // Replace spaces and special characters with hyphens
  str = str.replace(/[^a-z0-9 -]/g, '').replace(/\s+/g, '-');

  // Collapse multiple hyphens into a single hyphen
  str = str.replace(/-+/g, '-');

  return str;
}

module.exports = slugify;