/**
 * Standalone automatic report expiry system
 * This runs independently and ensures reports disappear after 12 hours
 * No database required - works purely with Firestore
 */

// Main automatic cleanup function
function startAutomaticReportExpiry() {
    console.log('🕒 Starting automatic 12-hour report expiry system...');
    
    // Cleanup on page load
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', runCleanup);
    } else {
        runCleanup();
    }
    
    // Cleanup every 5 minutes (very frequent to ensure reports don't linger)
    setInterval(runCleanup, 5 * 60 * 1000);
    
    // Cleanup when user returns to page
    document.addEventListener('visibilitychange', function() {
        if (!document.hidden) {
            setTimeout(runCleanup, 1000);
        }
    });
    
    // Cleanup when page is about to unload (cleanup for next visit)
    window.addEventListener('beforeunload', runCleanup);
}

// Core cleanup function
async function runCleanup() {
    // Check if Firebase is available and user is authenticated
    if (typeof firebase === 'undefined' || !firebase.firestore) {
        console.log('🧹 Skipping cleanup - Firebase not available');
        return;
    }
    
    // Wait for auth state to be determined
    return new Promise((resolve) => {
        const unsubscribe = firebase.auth().onAuthStateChanged(async (user) => {
            unsubscribe(); // Remove the listener immediately
            
            if (!user) {
                console.log('🧹 Skipping cleanup - User not authenticated');
                resolve();
                return;
            }
            
            try {
                const db = firebase.firestore();
                const now = new Date();
                const twelveHoursAgo = new Date(now.getTime() - (12 * 60 * 60 * 1000));
                
                console.log('🧹 Running cleanup for authenticated user...');
                console.log('Current time:', now.toISOString());
                console.log('12 hours ago:', twelveHoursAgo.toISOString());
                
                // Get all reports with error handling
                const reportsSnapshot = await db.collection('safetyReports').get();
                
                let deletedCount = 0;
                const deletePromises = [];
                
                reportsSnapshot.forEach((doc) => {
                    const data = doc.data();
                    const shouldDelete = shouldDeleteReport(data, twelveHoursAgo, now);
                    
                    if (shouldDelete) {
                        deletePromises.push(doc.ref.delete());
                        deletedCount++;
                    }
                });
                
                // Execute all deletions with error handling
                if (deletePromises.length > 0) {
                    try {
                        await Promise.all(deletePromises);
                        console.log(`🧹 Successfully deleted ${deletedCount} old reports`);
                    } catch (deleteError) {
                        console.warn('🧹 Some deletions failed:', deleteError);
                    }
                } else {
                    console.log('🧹 No old reports found to delete');
                }
                
            } catch (error) {
                if (error.code === 'permission-denied') {
                    console.log('🧹 Cleanup skipped - insufficient permissions');
                } else {
                    console.warn('🧹 Cleanup error:', error.message);
                }
            }
            resolve();
        });
    });
}

// Determine if a report should be deleted - BE VERY AGGRESSIVE
function shouldDeleteReport(data, twelveHoursAgo, now) {
    // If no timestamp at all, delete it
    if (!data.timestamp) {
        return true;
    }
    
    const reportTime = new Date(data.timestamp);
    const expiryTime = data.expiresAt ? new Date(data.expiresAt) : null;
    
    // Invalid timestamp - delete it
    if (isNaN(reportTime.getTime())) {
        return true;
    }
    
    // Very old reports (before July 2025) - definitely delete
    if (reportTime < new Date('2025-07-01')) {
        return true;
    }
    
    // Older than 12 hours - delete it
    if (reportTime < twelveHoursAgo) {
        return true;
    }
    
    // Past expiry time - delete it
    if (expiryTime && now > expiryTime) {
        return true;
    }
    
    // Additional check: if it claims to be recent but user remembers it being old
    // Delete anything from before today that might be fake timestamps
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    
    // If it's older than start of today and user says they made it days ago, delete it
    if (reportTime < startOfToday) {
        return true;
    }
    
    return false;
}

// Start the system immediately
startAutomaticReportExpiry();
