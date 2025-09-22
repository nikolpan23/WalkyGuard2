# WalkyGuard - Pedestrian Safety App

WalkyGuard is a comprehensive pedestrian safety application designed to help users stay safe while walking by providing real-time safety information, incident reporting, and emergency features.

## Features

### 🔐 Authentication System (Firebase)
- User registration and login with email/password
- Google Sign-In integration
- Password reset functionality
- Secure Firebase Authentication
- Real-time authentication state management

### 🗺️ Interactive Safety Map
- Real-time safety visualization with color-coded zones
- Google Maps integration
- Location-based incident display from Firestore
- Interactive location details
- Search functionality

### 🚨 Incident Reporting
- Easy-to-use category selection
- GPS-based location detection
- Photo and voice note attachments
- Anonymous reporting option
- Real-time form validation
- Data stored in Firestore database

### 👥 Emergency Features
- Emergency contact management
- SOS button with countdown
- Live location sharing
- Customizable alert settings
- Nearby user notifications

### ⚙️ Settings & Profile
- User profile management
- Privacy and safety settings
- Notification preferences
- Map customization options
- Data export functionality

## Technology Stack

### Frontend
- **HTML5** - Semantic markup
- **CSS3** - Modern styling with Flexbox/Grid
- **JavaScript (ES6+)** - Interactive functionality
- **Font Awesome** - Icons
- **Google Maps API** - Mapping functionality

### Backend & Database
- **Firebase Authentication** - User management and authentication
- **Cloud Firestore** - NoSQL database for real-time data
- **Firebase Hosting** - (Optional) Web hosting
- **PHP** - Legacy API endpoints (can be removed after Firebase migration)
- **PHP 7.4+** - Server-side logic
- **MySQL** - Database storage
- **JWT** - Authentication tokens
- **RESTful API** - Clean API design

### Development Environment
- **XAMPP** - Local development stack (optional, for legacy PHP endpoints)
- **Apache** - Web server
- **phpMyAdmin** - Database management (optional)

## Quick Start with Firebase

### Prerequisites
- Google account for Firebase
- Google Maps API key
- Web browser with geolocation support

### Firebase Setup (Recommended)

1. **Set up Firebase project** - See detailed guide in `FIREBASE_SETUP.md`
2. **Update Firebase configuration** in `assets/js/firebase-config.js`
3. **Configure Google Maps API** key in all PHP files
4. **Start local server** (XAMPP or any HTTP server)
5. **Test the app** at `http://localhost/safewalk/`

**✅ With Firebase, you don't need to set up MySQL database or PHP backend!**

---

## Alternative Installation (Legacy PHP + MySQL)

**Note: This setup is optional if you're using Firebase. Firebase handles authentication and database automatically.**

### Prerequisites
- XAMPP or similar local server environment
- Google Maps API key
- Web browser with geolocation support

### Setup Instructions

1. **Clone/Download the project**
   ```
   Place the project files in your XAMPP htdocs directory:
   c:\xampp\htdocs\safewalk\
   ```

2. **Start XAMPP Services**
   - Start Apache and MySQL services

3. **Database Setup** (Optional for demo)
   ```sql
   CREATE DATABASE walkyguard;
   USE walkyguard;
   
   -- Users table
   CREATE TABLE users (
       id INT AUTO_INCREMENT PRIMARY KEY,
       name VARCHAR(255) NOT NULL,
       email VARCHAR(255) UNIQUE NOT NULL,
       password VARCHAR(255) NOT NULL,
       created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
   );
   
   -- Incidents table
   CREATE TABLE incidents (
       id INT AUTO_INCREMENT PRIMARY KEY,
       user_id INT,
       category VARCHAR(50) NOT NULL,
       description TEXT,
       latitude DECIMAL(10, 8) NOT NULL,
       longitude DECIMAL(11, 8) NOT NULL,
       anonymous BOOLEAN DEFAULT FALSE,
       status ENUM('pending', 'approved', 'rejected') DEFAULT 'pending',
       created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
       FOREIGN KEY (user_id) REFERENCES users(id)
   );
   
   -- SOS Alerts table
   CREATE TABLE sos_alerts (
       id INT AUTO_INCREMENT PRIMARY KEY,
       user_id INT,
       contact_name VARCHAR(255),
       contact_phone VARCHAR(20),
       latitude DECIMAL(10, 8),
       longitude DECIMAL(11, 8),
       created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
       FOREIGN KEY (user_id) REFERENCES users(id)
   );
   ```

4. **Configure Google Maps API**
   - Get a Google Maps API key from Google Cloud Console
   - Replace `YOUR_API_KEY` in the HTML files with your actual API key

5. **Access the Application**
   - Open your browser and navigate to: `http://localhost/safewalk/`

## Demo Credentials

For testing purposes, you can use:
- **Email:** demo@walkyguard.com
- **Password:** demo123

## File Structure

```
safewalk/
├── index.php                 # Login/Register page
├── map.php                   # Main safety map interface
├── report.php                # Incident reporting form
├── friends.php               # Emergency contacts & SOS
├── settings.php              # User settings & profile
├── assets/
│   ├── css/
│   │   ├── style.css         # Global styles
│   │   ├── auth.css          # Authentication styles
│   │   ├── map.css           # Map page styles
│   │   ├── report.css        # Report form styles
│   │   ├── friends.css       # Friends & SOS styles
│   │   └── settings.css      # Settings page styles
│   └── js/
│       ├── auth.js           # Authentication logic
│       ├── map.js            # Map functionality
│       ├── report.js         # Report form logic
│       ├── friends.js        # Emergency features
│       └── settings.js       # Settings management
└── api/
    ├── config.php            # Database & API configuration
    ├── auth/
    │   ├── login.php         # User login endpoint
    │   ├── register.php      # User registration endpoint
    │   └── reset.php         # Password reset endpoint
    ├── incidents/
    │   └── get.php           # Get incidents data
    ├── reports/
    │   └── submit.php        # Submit incident reports
    └── sos/
        └── alert.php         # Send SOS alerts
```

## Key Features Explained

### Safety Map
- **Color Coding:** Green (safe), Yellow (moderate risk), Red (high risk)
- **Real-time Data:** Incidents update the safety visualization
- **Interactive:** Click on areas to see detailed safety information
- **User Location:** Shows current position with pulsing animation

### Incident Reporting
- **Categories:** Suspicious activity, poor lighting, harassment, road conditions, other
- **Media Support:** Photo uploads and voice recordings
- **Location Detection:** Automatic GPS coordinates with manual editing
- **Anonymous Option:** Users can report without revealing identity

### Emergency System
- **SOS Button:** Press and hold for 3 seconds to trigger
- **Emergency Contacts:** Add multiple contacts with relationships
- **Live Tracking:** Share real-time location with contacts
- **Multi-Alert:** SMS, email, and nearby user notifications

### Privacy & Security
- **JWT Authentication:** Secure token-based authentication
- **Data Encryption:** Passwords are hashed using PHP's password_hash()
- **Anonymous Reporting:** Users can contribute without identification
- **Location Privacy:** Users control when location is shared

## Browser Compatibility

- **Chrome 60+** ✅
- **Firefox 55+** ✅
- **Safari 11+** ✅
- **Edge 16+** ✅

### Required Browser Features
- Geolocation API
- Local Storage
- Fetch API
- Web Audio API (for SOS alerts)
- Vibration API (mobile devices)

## Mobile Responsiveness

The application is fully responsive and optimized for:
- **Desktop:** Full-featured experience
- **Tablet:** Touch-optimized interface
- **Mobile:** Thumb-friendly navigation and controls

## Development Notes

### Demo Mode
The application includes demo functionality that works without a database:
- Simulated user authentication
- Sample incident data
- Mock API responses

### Production Considerations
For production deployment:
1. Set up proper database with indexes
2. Implement real SMS/email services (Twilio, SendGrid)
3. Add proper error logging and monitoring
4. Implement rate limiting for API endpoints
5. Set up HTTPS and security headers
6. Configure proper backup and recovery

### Customization
The application is designed to be easily customizable:
- CSS variables for color schemes
- Modular JavaScript components
- Configurable map styles
- Extensible incident categories

## API Documentation

### Authentication Endpoints
- `POST /api/auth/login.php` - User login
- `POST /api/auth/register.php` - User registration
- `POST /api/auth/reset.php` - Password reset

### Data Endpoints
- `GET /api/incidents/get.php` - Retrieve incidents
- `POST /api/reports/submit.php` - Submit incident report
- `POST /api/sos/alert.php` - Send SOS alert

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

This project is open source and available under the MIT License.

## Support

For support or questions:
- Email: support@walkyguard.com
- Documentation: This README file
- Issues: Report bugs and feature requests

## Version

Current Version: 1.0.0
Release Date: June 23, 2025

---

**Stay Safe with WalkyGuard! 🚶‍♀️🛡️**
