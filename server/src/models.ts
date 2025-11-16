import mongoose, { Schema, Document, Model } from 'mongoose';

export interface UserDocument extends Document {
	username: string;
	email: string;
	passwordHash: string;
	createdAt: Date;
	lastLogin?: Date;
}

const userSchema = new Schema<UserDocument>({
	username: { type: String, required: true, unique: true, trim: true },
	email: { type: String, required: true, unique: true, lowercase: true, trim: true },
	passwordHash: { type: String, required: true },
	createdAt: { type: Date, default: () => new Date() },
	lastLogin: { type: Date },
});

export const User: Model<UserDocument> = mongoose.models.User || mongoose.model<UserDocument>('User', userSchema);

export interface InterviewFeedbackItem {
	question: string;
	answer: string;
	feedback?: string;
}

export interface InterviewSessionDocument extends Document {
	userId: mongoose.Types.ObjectId;
	clientId?: string;
	type: string; // behavioral/technical/leadership
	level: string; // junior/mid/senior
	role: string;
	duration: number; // seconds
	score: number;
	feedback: InterviewFeedbackItem[];
	strengths: string[];
	improvements: string[];
	createdAt: Date;
}

const interviewFeedbackItemSchema = new Schema<InterviewFeedbackItem>({
	question: { type: String, required: true },
	answer: { type: String, required: true },
	feedback: { type: String },
});

const interviewSessionSchema = new Schema<InterviewSessionDocument>({
	userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
	// optional clientId for anonymous users (e.g. local anon id). Stored to enable
	// deduplication of generated questions for the same client even when not logged-in.
	clientId: { type: String, index: true },
	type: { type: String, required: true },
	level: { type: String, required: true },
	role: { type: String, required: true },
	duration: { type: Number, required: true },
	score: { type: Number, required: true },
	feedback: { type: [interviewFeedbackItemSchema], default: [] },
	strengths: { type: [String], default: [] },
	improvements: { type: [String], default: [] },
	createdAt: { type: Date, default: () => new Date() },
});

export const InterviewSession: Model<InterviewSessionDocument> = mongoose.models.InterviewSession || mongoose.model<InterviewSessionDocument>('InterviewSession', interviewSessionSchema);

export interface IssuedQuestionDocument extends Document {
	userId?: mongoose.Types.ObjectId | null;
	clientId?: string | null;
	question: string;
	normalized: string; // normalized fingerprint used for dedupe
	type?: string;
	role?: string;
	level?: string;
	createdAt: Date;
}

const issuedQuestionSchema = new Schema<IssuedQuestionDocument>({
	userId: { type: Schema.Types.ObjectId, ref: 'User', index: true, required: false },
	clientId: { type: String, index: true, required: false },
	question: { type: String, required: true },
	normalized: { type: String, required: true, index: true },
	type: { type: String },
	role: { type: String },
	level: { type: String },
	createdAt: { type: Date, default: () => new Date() }
});

// composite index to help lookups per user/client
issuedQuestionSchema.index({ normalized: 1, clientId: 1, userId: 1 });

export const IssuedQuestion: Model<IssuedQuestionDocument> = mongoose.models.IssuedQuestion || mongoose.model<IssuedQuestionDocument>('IssuedQuestion', issuedQuestionSchema);

