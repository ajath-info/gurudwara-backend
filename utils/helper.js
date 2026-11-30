import jwt from 'jsonwebtoken';
import * as DOTENV from './dotenv.js'
import {format} from 'date-fns';


/**
 * 
 */

export const apiResponse = (res, {error = false, code = 200, status = 1, message, payload = {}} = {}) => {
    const responseBody = {error , code , status , message, payload};
    res.status(code).json(responseBody)
}

/** 
 * 
 */
export const generateToken = async(id) => { 
    try { 
        const payload = {id}
        const token = jwt.sign(payload, DOTENV.JWT_SECRET_KEY, {expiresIn : '30d'});
        return token;
    }catch(err){ 
        next(err);
    }
}

/**
 * 
 */
export const generateOTP = () => {
  // Generate a random 4-digit OTP
  const otp = Math.floor(1000 + Math.random() * 9000);
  return otp;
};

/**
 * Safely normalise an image_urls value coming from MySQL.
 * mysql2 returns JSON columns already parsed (array), but older rows / string
 * columns may be a JSON string. Always returns an array.
 */
export const parseImageUrls = (value) => {
  if (!value) return [];
  if (Array.isArray(value)) return value;
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : parsed ? [parsed] : [];
    } catch {
      return value.trim() ? [value] : [];
    }
  }
  return [];
};

/**
 * 
*/  
export const formatDateTime = (dateValue) => {
  if (!dateValue || dateValue === "0000-00-00 00:00:00") {
    return null;
  }

  try {
    const date = new Date(dateValue);
    if (isNaN(date.getTime())) {
      return null;
    }

    return format(date, "yyyy-MM-dd HH:mm:ss");
  } catch (error) {
    console.error("Date formatting error:", error);
    return null;
  }
};