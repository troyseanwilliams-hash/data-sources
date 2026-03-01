import { users, type User, type UpsertUser } from "@shared/models/auth";
import { db } from "../../db";
import { eq } from "drizzle-orm";

// Interface for auth storage operations
// (IMPORTANT) These user operations are mandatory for Replit Auth.
export interface IAuthStorage {
  getUser(id: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
}

class AuthStorage implements IAuthStorage {
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const { salutation, mobilePhone, smsOptIn, emailOptIn, welcomeCompleted, ...authFields } = userData as any;
    const updateSet: Record<string, any> = {
      ...authFields,
      updatedAt: new Date(),
    };
    if (salutation !== undefined) updateSet.salutation = salutation;
    if (mobilePhone !== undefined) updateSet.mobilePhone = mobilePhone;
    if (smsOptIn !== undefined) updateSet.smsOptIn = smsOptIn;
    if (emailOptIn !== undefined) updateSet.emailOptIn = emailOptIn;
    if (welcomeCompleted !== undefined) updateSet.welcomeCompleted = welcomeCompleted;
    const [user] = await db
      .insert(users)
      .values(userData)
      .onConflictDoUpdate({
        target: users.id,
        set: updateSet,
      })
      .returning();
    return user;
  }
}

export const authStorage = new AuthStorage();
