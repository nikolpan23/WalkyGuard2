/**
 * Client-side Firestore cleanup utilities
 * This handles automatic cleanup of expired reports from Firestore
 */

// Function to delete expired reports from Firestore (older than 12 hours)
async function cleanupExpiredFirestoreReports() {
    if (typeof firebase === 'undefined' || !firebase.firestore) {
        console.log('Firebase not available for cleanup');
        return { success: false, error: 'Firebase not available' };
    }
    
    // Check if user is authenticated first
    const user = firebase.auth().currentUser;
    if (!user) {
        console.log('Skipping cleanup - user not authenticated');
        return { success: false, error: 'User not authenticated' };
    }
    
    try {
        const db = firebase.firestore();
        const now = new Date();
        const twelveHoursAgo = new Date(Date.now() - (12 * 60 * 60 * 1000));
        
        console.log('Starting Firestore cleanup for reports older than:', twelveHoursAgo);
        
        // Get ALL reports first to check their timestamps and expiry
        const allReportsQuery = db.collection('safetyReports');
        const querySnapshot = await allReportsQuery.get();
        
        let deletedCount = 0;
        const deletePromises = [];
        
        querySnapshot.forEach((doc) => {
            const data = doc.data();
            const reportTime = new Date(data.timestamp);
            const expiryTime = data.expiresAt ? new Date(data.expiresAt) : null;
            
            // Delete if:
            // 1. Older than 12 hours OR
            // 2. Past its expiry time OR
            // 3. Invalid timestamp OR
            // 4. Very old (safety measure)
            const shouldDelete = 
                isNaN(reportTime.getTime()) || 
                reportTime < twelveHoursAgo ||
                (expiryTime && now > expiryTime) ||
                reportTime < new Date('2025-01-01'); // Delete anything older than 2025
            
            if (shouldDelete) {
                console.log('Marking for deletion:', doc.id, {
                    timestamp: data.timestamp,
                    age: isNaN(reportTime.getTime()) ? 'invalid' : Math.round((now - reportTime) / (1000 * 60 * 60)) + 'h',
                    reason: isNaN(reportTime.getTime()) ? 'invalid_timestamp' : 
                            reportTime < twelveHoursAgo ? 'expired' : 
                            (expiryTime && now > expiryTime) ? 'past_expiry' : 'old'
                });
                deletePromises.push(doc.ref.delete());
                deletedCount++;
            }
        });
        
        // Execute all deletions
        await Promise.all(deletePromises);
        
        console.log(`Successfully deleted ${deletedCount} expired reports from Firestore`);
        
        return {
            success: true,
            message: `Deleted ${deletedCount} expired reports`,
            deletedCount: deletedCount
        };
        
    } catch (error) {
        console.error('Error cleaning up expired Firestore reports:', error);
        return {
            success: false,
            error: error.message
        };
    }
}

// Function to cleanup expired incidents from Firestore
async function cleanupExpiredFirestoreIncidents() {
    if (typeof firebase === 'undefined' || !firebase.firestore) {
        console.log('Firebase not available for cleanup');
        return { success: false, error: 'Firebase not available' };
    }
    
    try {
        const db = firebase.firestore();
        const twelveHoursAgo = new Date(Date.now() - (12 * 60 * 60 * 1000));
        
        console.log('Starting aggressive Firestore cleanup for incidents older than:', twelveHoursAgo);
        
        // Get ALL incidents first to check their timestamps
        const allIncidentsQuery = db.collection('incidents');
        const querySnapshot = await allIncidentsQuery.get();
        
        let deletedCount = 0;
        const deletePromises = [];
        
        querySnapshot.forEach((doc) => {
            const data = doc.data();
            const incidentTime = new Date(data.timestamp);
            
            // Delete if older than 12 hours OR if timestamp is invalid/very old
            if (isNaN(incidentTime.getTime()) || incidentTime < twelveHoursAgo) {
                console.log('Deleting expired/invalid incident:', doc.id, {
                    timestamp: data.timestamp,
                    parsedTime: incidentTime,
                    isOld: incidentTime < twelveHoursAgo,
                    isInvalid: isNaN(incidentTime.getTime())
                });
                deletePromises.push(doc.ref.delete());
                deletedCount++;
            }
        });
        
        // Execute all deletions
        await Promise.all(deletePromises);
        
        console.log(`Successfully deleted ${deletedCount} expired incidents from Firestore`);
        
        return {
            success: true,
            message: `Deleted ${deletedCount} expired incidents`,
            deletedCount: deletedCount
        };
        
    } catch (error) {
        console.error('Error cleaning up expired Firestore incidents:', error);
        return {
            success: false,
            error: error.message
        };
    }
}

// Function to run complete cleanup (both reports and incidents)
async function runFirestoreCleanup() {
    console.log('Starting comprehensive Firestore cleanup...');
    
    const results = await Promise.allSettled([
        cleanupExpiredFirestoreReports(),
        cleanupExpiredFirestoreIncidents()
    ]);
    
    const reportsResult = results[0].status === 'fulfilled' ? results[0].value : { success: false, error: results[0].reason };
    const incidentsResult = results[1].status === 'fulfilled' ? results[1].value : { success: false, error: results[1].reason };
    
    const totalDeleted = (reportsResult.deletedCount || 0) + (incidentsResult.deletedCount || 0);
    
    console.log('Firestore cleanup completed:', {
        reports: reportsResult,
        incidents: incidentsResult,
        totalDeleted: totalDeleted
    });
    
    return {
        success: reportsResult.success && incidentsResult.success,
        reports: reportsResult,
        incidents: incidentsResult,
        totalDeleted: totalDeleted
    };
}

// Auto-cleanup function that runs when the page loads
function initAutoCleanup() {
    // Run immediate aggressive cleanup when the page loads
    document.addEventListener('DOMContentLoaded', function() {
        console.log('🧹 Starting automatic cleanup system...');
        
        // Wait a bit for Firebase to initialize
        setTimeout(() => {
            runFirestoreCleanup().then(result => {
                if (result && result.totalDeleted > 0) {
                    console.log(`🧹 Initial cleanup: Removed ${result.totalDeleted} old reports`);
                }
            });
        }, 3000); // Increased delay to ensure Firebase is ready
    });
    
    // Set up very frequent cleanup every 10 minutes
    setInterval(() => {
        console.log('🧹 Running automatic periodic cleanup...');
        runFirestoreCleanup().then(result => {
            if (result && result.totalDeleted > 0) {
                console.log(`🧹 Periodic cleanup: Removed ${result.totalDeleted} old reports`);
            }
        });
    }, 10 * 60 * 1000); // Run every 10 minutes for aggressive cleanup
    
    // Also run cleanup whenever the page becomes visible (user switches back to tab)
    document.addEventListener('visibilitychange', function() {
        if (!document.hidden) {
            console.log('🧹 Page visible - running cleanup...');
            setTimeout(() => {
                runFirestoreCleanup();
            }, 1000);
        }
    });
}

// Debug function to check what reports exist in Firestore
async function debugCheckReports() {
    if (typeof firebase === 'undefined' || !firebase.firestore) {
        console.log('Firebase not available');
        return;
    }
    
    try {
        const db = firebase.firestore();
        const now = new Date();
        const twelveHoursAgo = new Date(now.getTime() - (12 * 60 * 60 * 1000));
        
        console.log('🔍 DEBUGGING REPORTS');
        console.log('Current time:', now);
        console.log('12 hours ago:', twelveHoursAgo);
        
        // Check reports collection
        const reportsSnapshot = await db.collection('safetyReports').get();
        console.log('📄 REPORTS COLLECTION:');
        reportsSnapshot.forEach((doc) => {
            const data = doc.data();
            const reportTime = new Date(data.timestamp);
            const age = (now - reportTime) / (1000 * 60 * 60); // hours
            console.log(`- ${doc.id}: ${data.timestamp} (${age.toFixed(1)}h old) - ${age > 12 ? 'EXPIRED' : 'VALID'}`);
        });
        
        // Check incidents collection
        const incidentsSnapshot = await db.collection('incidents').get();
        console.log('🚨 INCIDENTS COLLECTION:');
        incidentsSnapshot.forEach((doc) => {
            const data = doc.data();
            const incidentTime = new Date(data.timestamp);
            const age = (now - incidentTime) / (1000 * 60 * 60); // hours
            console.log(`- ${doc.id}: ${data.timestamp} (${age.toFixed(1)}h old) - ${age > 12 ? 'EXPIRED' : 'VALID'}`);
        });
        
    } catch (error) {
        console.error('Debug error:', error);
    }
}

// Initialize auto cleanup
initAutoCleanup();

// Make functions available globally
window.cleanupExpiredFirestoreReports = cleanupExpiredFirestoreReports;
window.cleanupExpiredFirestoreIncidents = cleanupExpiredFirestoreIncidents;
window.runFirestoreCleanup = runFirestoreCleanup;
window.debugCheckReports = debugCheckReports;
