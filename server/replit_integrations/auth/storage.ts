import { users, type User, type UpsertUser } from "@shared/models/auth";
import { db } from "../../db";
import { eq, sql } from "drizzle-orm";
import bcrypt from "bcryptjs";

export interface IAuthStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
  createUser(email: string, password: string, firstName: string, lastName: string): Promise<User>;
  verifyPassword(plainPassword: string, hashedPassword: string): Promise<boolean>;
  setPasswordIfDifferent(id: string, plainPassword: string): Promise<boolean>;
}

class AuthStorage implements IAuthStorage {
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const normalized = email.toLowerCase().trim();
    const [user] = await db.select().from(users).where(sql`LOWER(${users.email}) = ${normalized}`);
    return user;
  }

  async createUser(email: string, password: string, firstName: string, lastName: string): Promise<User> {
    const hashedPassword = await bcrypt.hash(password, 12);
    const [user] = await db
      .insert(users)
      .values({
        email: email.toLowerCase(),
        password: hashedPassword,
        firstName,
        lastName,
      })
      .returning();
    return user;
  }

  async verifyPassword(plainPassword: string, hashedPassword: string): Promise<boolean> {
    return bcrypt.compare(plainPassword, hashedPassword);
  }

  async setPasswordIfDifferent(id: string, plainPassword: string): Promise<boolean> {
    const user = await this.getUser(id);
    if (!user) return false;
    if (user.password && await this.verifyPassword(plainPassword, user.password)) return false;
    const hashedPassword = await bcrypt.hash(plainPassword, 12);
    await db.update(users).set({ password: hashedPassword }).where(eq(users.id, user.id));
    return true;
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
