// Storage adapter — currently uses inline base64/MongoDB storage.
// Swap implementations here to migrate to S3 or Cloudinary later.

async function saveResume({ fileName, mimeType, size, dataUrl }) {
  return { fileName, mimeType, size, dataUrl, uploadedAt: new Date() };
}

async function savePicture({ dataUrl }) {
  return { dataUrl };
}

module.exports = { saveResume, savePicture };
