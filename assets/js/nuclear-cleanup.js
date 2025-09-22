/**
 * Nuclear Cleanup
 * 
 * This module handles aggressive cleanup of expired reports and user data.
 * It's designed to ensure maximum privacy and data minimization.
 */

import { firebaseConfig } from './firebase-config.js';

console.log('☢️ Nuclear Cleanup module loaded');

// Default expiry time for reports: 12 hours in milliseconds
const DEFAULT_EXPIRY_TIME = 12 * 60 * 60 * 1000;

// Maximum age for incident data
const MAX_INCIDENT_AGE_DAYS = 7;

/**
 * Aggressively clean up expired reports from Firestore
 */
async function cleanupExpiredReports() {
    console.log('🧹 Starting nuclear cleanup of expired reports...');
    
    try {
        // Get Firestore reference
        const db = firebase.firestore();
        
        // Current time
        const now = new Date();
        
        // Default expiry time: reports older than 12 hours
        const defaultExpiryTime = new Date(now - DEFAULT_EXPIRY_TIME);
        
        // Calculate cutoff time for older incidents
        const maxAgeCutoff = new Date();
        maxAgeCutoff.setDate(maxAgeCutoff.getDate() - MAX_INCIDENT_AGE_DAYS);
        
        console.log('🔍 Looking for reports older than:', defaultExpiryTime);
        console.log('🔍 Absolute max age cutoff:', maxAgeCutoff);
        
        // Get all reports
        const reportsSnapshot = await db.collection('safetyReports').get();
        
        if (reportsSnapshot.empty) {
            console.log('📭 No reports found to clean up');
            return;
        }
        
        // Array to hold batch operations
        const batchOperations = [];
        let currentBatch = db.batch();
        let operationCount = 0;
        const MAX_BATCH_SIZE = 500; // Firestore limit
        
        // Counter for cleanup stats
        let totalReports = 0;
        let expiredReports = 0;
        let explicitExpiry = 0;
        let defaultExpiry = 0;
        let maxAgeExpiry = 0;
        
        // Process each report
        reportsSnapshot.forEach(doc => {
            totalReports++;
            const report = doc.data();
            let shouldDelete = false;
            let reason = '';
            
            // Check explicit expiry time
            if (report.expiresAt) {
                const expiryTime = new Date(report.expiresAt);
                if (expiryTime < now) {
                    shouldDelete = true;
                    reason = 'explicit expiry time';
                    explicitExpiry++;
                }
            }
            
            // Check timestamp if not already marked for deletion
            if (!shouldDelete && report.timestamp) {
                let reportTime;
                
                if (report.timestamp.toDate) {
                    // Firestore timestamp
                    reportTime = report.timestamp.toDate();
                } else if (report.timestamp.seconds) {
                    // Serialized Firestore timestamp
                    reportTime = new Date(report.timestamp.seconds * 1000);
                } else if (typeof report.timestamp === 'string') {
                    // ISO string
                    reportTime = new Date(report.timestamp);
                } else if (typeof report.timestamp === 'number') {
                    // Unix timestamp
                    reportTime = new Date(report.timestamp);
                }
                
                if (reportTime && reportTime < defaultExpiryTime) {
                    shouldDelete = true;
                    reason = 'default 12-hour expiry';
                    defaultExpiry++;
                }
                
                // Absolute maximum age check
                if (!shouldDelete && reportTime && reportTime < maxAgeCutoff) {
                    shouldDelete = true;
                    reason = `exceeded maximum age of ${MAX_INCIDENT_AGE_DAYS} days`;
                    maxAgeExpiry++;
                }
            }
            
            // Delete if necessary
            if (shouldDelete) {
                expiredReports++;
                console.log(`🗑️ Deleting report ${doc.id} (${reason})`);
                
                // Add delete operation to current batch
                currentBatch.delete(doc.ref);
                operationCount++;
                
                // If batch is full, commit it and start a new one
                if (operationCount >= MAX_BATCH_SIZE) {
                    batchOperations.push(currentBatch.commit());
                    currentBatch = db.batch();
                    operationCount = 0;
                }
            }
        });
        
        // Commit any remaining operations
        if (operationCount > 0) {
            batchOperations.push(currentBatch.commit());
        }
        
        // Wait for all batches to complete
        if (batchOperations.length > 0) {
            console.log(`🔥 Committing ${batchOperations.length} batch operations...`);
            await Promise.all(batchOperations);
            console.log('✅ Batch operations completed');
        }
        
        // Log cleanup statistics
        console.log('📊 Cleanup Statistics:');
        console.log(`Total reports examined: ${totalReports}`);
        console.log(`Total reports deleted: ${expiredReports}`);
        console.log(`  - Explicit expiry: ${explicitExpiry}`);
        console.log(`  - Default 12h expiry: ${defaultExpiry}`);
        console.log(`  - Max age expiry: ${maxAgeExpiry}`);
        
    } catch (error) {
        console.error('❌ Error during nuclear cleanup:', error);
    }
}

/**
 * Initialize cleanup by setting up listeners for
 * visibility changes and periodic checks
 */
function initializeCleanup() {
    console.log('🚀 Initializing nuclear cleanup system...');
    
    // Check for expired reports on page load
    cleanupExpiredReports();
    
    // Set up periodic cleanup checks
    // Run every 5 minutes
    setInterval(cleanupExpiredReports, 5 * 60 * 1000);
    
    // Run cleanup when page becomes visible
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
            console.log('📱 Page is visible, running cleanup check...');
            cleanupExpiredReports();
        }
    });
    
    console.log('✅ Nuclear cleanup system initialized');
}

// Run initialization
initializeCleanup();

// Export functions for external use
export {
    cleanupExpiredReports
};