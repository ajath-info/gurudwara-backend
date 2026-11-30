import dotenv from 'dotenv';
dotenv.config({silent : true});

//PORT 
export const PORT = process.env.PORT || 3000; 

// NODE ENVIRONMENT 
export const NODE_ENV = process.env.NODE_ENV || 'development'; 

// DATATBASE
export const DB_HOST = process.env.DB_HOST;
export const DB_USER = process.env.DB_USER;
export const DB_PASS = process.env.DB_PASS;
export const DB_NAME = process.env.DB_NAME;
export const DB_PORT = process.env.DB_PORT;

// AUTHENTICATION
export const JWT_SECRET_KEY = process.env.JWT_SECRET_KEY;

// SESSION SECRET 
export const SESSION_SECRET = process.env.SESSION_SECRET;

// ENCRYPTION SECRET
export const ENCRYPTION_SECRET = process.env.ENCRYPTION_SECRET;

// PUBLIC BASE URL (used to build absolute image URLs for the mobile app)
export const BASE_URL = process.env.BASE_URL || '';

// Set COOKIE_SECURE=true only when the site is served over HTTPS
export const COOKIE_SECURE = process.env.COOKIE_SECURE === 'true';

// FIXED OTP for test/review numbers (comma separated 10 digit numbers)
export const FIXED_OTP_PHONES = (process.env.FIXED_OTP_PHONES ?? '6397217327')
  .split(',')
  .map((p) => p.replace(/\D/g, '').slice(-10))
  .filter((p) => p.length === 10);
export const FIXED_OTP = process.env.FIXED_OTP || '1234';
