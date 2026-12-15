import cloudinary from './src/config/cloudinary.js';

async function testConnection() {
  try {
    console.log('Connecting to Cloudinary...');

    console.log(
      'Cloud Name:',
      process.env.CLOUDINARY_CLOUD_NAME
    );

    const result = await cloudinary.api.ping();

    console.log('Cloudinary connected successfully!');
    console.log(result);

  } catch (error) {
    console.error('Cloudinary connection failed:');
    console.error(error.message);
    process.exitCode = 1;
  }
}

testConnection();