#!/bin/bash

set -e

echo "Urban Quest Deployment Script"
echo "=================================="
echo ""

if ! command -v firebase &> /dev/null
then
    echo "[ERROR] Firebase CLI is not installed."
    echo "Install it with: npm install -g firebase-tools"
    exit 1
fi

echo "[OK] Firebase CLI found"
echo ""

if ! firebase projects:list &> /dev/null
then
    echo "[ERROR] You are not logged in to Firebase."
    echo "Run: firebase login"
    exit 1
fi

echo "[OK] Logged in to Firebase"
echo ""

echo "What would you like to deploy?"
echo "1) Everything (rules, indexes, functions, hosting)"
echo "2) Firestore (rules + indexes)"
echo "3) Firestore rules only"
echo "4) Firestore indexes only"
echo "5) Storage rules only"
echo "6) Functions only"
echo "7) Hosting only"
echo "8) Rules and hosting (no functions)"
echo "9) Cancel"
echo ""
read -p "Enter your choice (1-9): " choice

case $choice in
    1)
        echo ""
        echo "[DEPLOY] Deploying everything..."
        echo ""
        
        if [ ! -d "functions/node_modules" ]; then
            echo "[INSTALL] Installing function dependencies..."
            cd functions
            npm install
            cd ..
        fi
        
        firebase deploy
        ;;
    2)
        echo ""
        echo "[DEPLOY] Deploying Firestore (rules + indexes)..."
        firebase deploy --only firestore
        ;;
    3)
        echo ""
        echo "[DEPLOY] Deploying Firestore rules..."
        firebase deploy --only firestore:rules
        ;;
    4)
        echo ""
        echo "[DEPLOY] Deploying Firestore indexes..."
        firebase deploy --only firestore:indexes
        ;;
    5)
        echo ""
        echo "[DEPLOY] Deploying Storage rules..."
        firebase deploy --only storage:rules
        ;;
    6)
        echo ""
        echo "[DEPLOY] Deploying Functions..."
        
        if [ ! -d "functions/node_modules" ]; then
            echo "[INSTALL] Installing function dependencies..."
            cd functions
            npm install
            cd ..
        fi
        
        firebase deploy --only functions
        ;;
    7)
        echo ""
        echo "[DEPLOY] Deploying Hosting..."
        firebase deploy --only hosting
        ;;
    8)
        echo ""
        echo "[DEPLOY] Deploying rules and hosting..."
        firebase deploy --only firestore,storage:rules,hosting
        ;;
    9)
        echo ""
        echo "[CANCEL] Deployment cancelled"
        exit 0
        ;;
    *)
        echo ""
        echo "[ERROR] Invalid choice"
        exit 1
        ;;
esac

echo ""
echo "[OK] Deployment complete!"
echo ""
echo "Your app should be live at:"
firebase hosting:channel:list 2>/dev/null | grep -A 1 "live" || echo "Run 'firebase open hosting:site' to see your URL"
echo ""
echo "To view your Firebase Console:"
echo "   firebase open"
echo ""
echo "To view logs:"
echo "   firebase functions:log"
echo ""
