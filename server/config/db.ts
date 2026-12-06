import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { env } from './env.ts';

let memoryServer: MongoMemoryServer | null = null;
let connectedUri = '';

export async function connectDatabase(): Promise<string> {
  if (mongoose.connection.readyState === 1) {
    return connectedUri;
  }

  if (env.mongodbUri) {
    await mongoose.connect(env.mongodbUri);
    connectedUri = env.mongodbUri;
    console.log('[DB] Connected to configured MongoDB URI');
    return connectedUri;
  }

  // Fallback for local evaluation/preview when MONGODB_URI is not yet set
  const localDbPath = path.resolve(process.cwd(), '.mongodb-data');
  if (!fs.existsSync(localDbPath)) {
    fs.mkdirSync(localDbPath, { recursive: true });
  }

  try {
    memoryServer = await MongoMemoryServer.create({
      instance: {
        dbPath: localDbPath,
        storageEngine: 'wiredTiger',
      },
    });
  } catch {
    // Fallback to pure in-memory if wiredTiger directory lock fails
    memoryServer = await MongoMemoryServer.create();
  }

  const uri = memoryServer.getUri('transparent_donation_system');
  await mongoose.connect(uri);
  connectedUri = uri;
  console.log('[DB] Connected to embedded MongoDB server (set MONGODB_URI in .env for external MongoDB Atlas)');
  return uri;
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
