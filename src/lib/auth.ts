import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'bazaar-booking-app-jwt-secret-key-12345';

export interface TokenPayload {
  id: string;
  username: string;
  role: string;
}

export const signToken = (payload: TokenPayload): string => {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });
};

export const verifyAuth = (req: Request): TokenPayload | null => {
  const authHeader = req.headers.get('authorization');
  if (!authHeader) return null;

  const token = authHeader.split(' ')[1];
  if (!token) return null;

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as TokenPayload;
    return decoded;
  } catch (err) {
    return null;
  }
};
