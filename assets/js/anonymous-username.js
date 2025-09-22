/**
 * Anonymous Username System for WalkyGuard
 * Provides safety through anonymous identifiers while maintaining consistency
 */

// Anonymous username generator and manager
class AnonymousUserManager {
    constructor() {
        this.userCounter = null;
        this.init();
    }

    async init() {
        // Initialize counter from Firestore
        await this.initializeCounter();
    }

    async initializeCounter() {
        if (typeof firebase === 'undefined' || !firebase.firestore) {
            console.warn('Firebase not available for anonymous username system');
            return;
        }

        try {
            const db = firebase.firestore();
            const counterDoc = await db.collection('system').doc('userCounter').get();
            
            if (!counterDoc.exists) {
                // Initialize counter
                await db.collection('system').doc('userCounter').set({
                    count: 0,
                    lastUpdated: new Date().toISOString()
                });
                this.userCounter = 0;
            } else {
                this.userCounter = counterDoc.data().count || 0;
            }
        } catch (error) {
            console.warn('Could not initialize user counter:', error);
            this.userCounter = Math.floor(Math.random() * 1000); // Fallback to random
        }
    }

    async getNextUserNumber() {
        if (typeof firebase === 'undefined' || !firebase.firestore) {
            return Math.floor(Math.random() * 9999) + 1;
        }

        try {
            const db = firebase.firestore();
            const counterRef = db.collection('system').doc('userCounter');
            
            // Use a transaction to safely increment the counter
            const newCount = await db.runTransaction(async (transaction) => {
                const counterDoc = await transaction.get(counterRef);
                const currentCount = counterDoc.exists ? (counterDoc.data().count || 0) : 0;
                const newCount = currentCount + 1;
                
                transaction.set(counterRef, {
                    count: newCount,
                    lastUpdated: new Date().toISOString()
                });
                
                return newCount;
            });
            
            return newCount;
        } catch (error) {
            console.warn('Could not get next user number:', error);
            return Math.floor(Math.random() * 9999) + 1; // Fallback
        }
    }

    generateAnonymousUsername(userNumber) {
        // Generate different types of anonymous usernames for variety
        const prefixes = ['Guard'];
        const randomPrefix = prefixes[userNumber % prefixes.length];
        return `${randomPrefix}${userNumber}`;
    }

    async createUserProfile(user) {
        if (!user || typeof firebase === 'undefined' || !firebase.firestore) {
            return null;
        }

        try {
            const db = firebase.firestore();
            const userRef = db.collection('users').doc(user.uid);
            const userDoc = await userRef.get();
            
            if (!userDoc.exists) {
                // Create new user profile with anonymous username
                const userNumber = await this.getNextUserNumber();
                const anonymousUsername = this.generateAnonymousUsername(userNumber);
                
                const profile = {
                    uid: user.uid,
                    email: user.email,
                    anonymousUsername: anonymousUsername,
                    userNumber: userNumber,
                    realName: user.displayName || '',
                    createdAt: new Date().toISOString(),
                    lastActive: new Date().toISOString(),
                    privacySettings: {
                        showRealNameToFriends: false, // Default to private
                        allowFriendRequests: true,
                        shareLocationWithFriends: false
                    },
                    stats: {
                        reportsSubmitted: 0,
                        helpfulVotes: 0
                    }
                };
                
                await userRef.set(profile);
                console.log('Created user profile with anonymous username:', anonymousUsername);
                return profile;
            } else {
                // Update last active time
                await userRef.update({
                    lastActive: new Date().toISOString()
                });
                return userDoc.data();
            }
        } catch (error) {
            console.error('Error creating/updating user profile:', error);
            return null;
        }
    }

    async getUserProfile(uid) {
        if (!uid || typeof firebase === 'undefined' || !firebase.firestore) {
            return null;
        }

        try {
            const db = firebase.firestore();
            const userDoc = await db.collection('users').doc(uid).get();
            return userDoc.exists ? userDoc.data() : null;
        } catch (error) {
            console.error('Error getting user profile:', error);
            return null;
        }
    }

    async getDisplayName(uid, viewerUid = null, areFriends = false) {
        const profile = await this.getUserProfile(uid);
        if (!profile) {
            return 'Unknown User';
        }

        // Show real name only if:
        // 1. It's the same user viewing their own profile, OR
        // 2. They are friends AND user allows showing real name to friends
        if (uid === viewerUid) {
            return profile.realName || profile.email || profile.anonymousUsername;
        }

        if (areFriends && profile.privacySettings?.showRealNameToFriends) {
            return profile.realName || profile.anonymousUsername;
        }

        // Default to anonymous username for safety
        return profile.anonymousUsername || `Guard${profile.userNumber || 'X'}`;
    }

    async updatePrivacySettings(uid, settings) {
        if (!uid || typeof firebase === 'undefined' || !firebase.firestore) {
            return false;
        }

        try {
            const db = firebase.firestore();
            await db.collection('users').doc(uid).update({
                privacySettings: settings,
                lastUpdated: new Date().toISOString()
            });
            return true;
        } catch (error) {
            console.error('Error updating privacy settings:', error);
            return false;
        }
    }
}

// Global instance
const anonymousUserManager = new AnonymousUserManager();

// Make it available globally
window.anonymousUserManager = anonymousUserManager;
