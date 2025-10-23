#!/bin/bash

echo "🚀 Urban Quest - GitHub Setup"
echo "=============================="
echo ""

if [ ! -d ".git" ]; then
    echo "❌ Error: Git not initialized!"
    echo "Run: git init"
    exit 1
fi

echo "Step 1: Configure Git"
echo "---------------------"
read -p "Enter your name (for git commits): " git_name
read -p "Enter your email (must match GitHub): " git_email

git config user.name "$git_name"
git config user.email "$git_email"

echo "✅ Git configured with:"
echo "   Name: $git_name"
echo "   Email: $git_email"
echo ""

echo "Step 2: Checking files to be committed..."
echo "----------------------------------------"
git status --short | head -20
echo ""
total_files=$(git status --short | wc -l)
echo "Total files to commit: $total_files"
echo ""

echo "⚠️  IMPORTANT: Checking for sensitive files..."
if [ -f "serviceAccountKey.json" ]; then
    echo "❌ WARNING: serviceAccountKey.json found! This should NOT be committed!"
    read -p "Add to .gitignore? (y/n): " add_ignore
    if [ "$add_ignore" = "y" ]; then
        echo "serviceAccountKey.json" >> .gitignore
        echo "✅ Added to .gitignore"
    fi
fi

if [ -f ".env" ]; then
    echo "⚠️  WARNING: .env file found! This may contain secrets!"
    read -p "Add to .gitignore? (y/n): " add_env_ignore
    if [ "$add_env_ignore" = "y" ]; then
        echo ".env" >> .gitignore
        echo "✅ Added to .gitignore"
    fi
fi
echo ""

echo "Step 3: Staging files..."
echo "------------------------"
read -p "Stage all files? (y/n): " stage_files
if [ "$stage_files" = "y" ]; then
    git add .
    echo "✅ All files staged"
else
    echo "❌ Cancelled. Stage files manually with: git add ."
    exit 1
fi
echo ""

echo "Step 4: Creating commit..."
echo "-------------------------"
read -p "Enter commit message (or press Enter for default): " commit_msg
if [ -z "$commit_msg" ]; then
    commit_msg="Initial commit: Urban Quest game with Firebase"
fi

git commit -m "$commit_msg"
echo "✅ Commit created"
echo ""

echo "Step 5: Connect to GitHub"
echo "------------------------"
echo "First, create a repository on GitHub:"
echo "  1. Go to: https://github.com/new"
echo "  2. Name it: urban-quest (or your choice)"
echo "  3. Make it Public or Private"
echo "  4. DO NOT initialize with README/gitignore/license"
echo "  5. Click 'Create repository'"
echo ""
read -p "Have you created the repository? (y/n): " repo_created

if [ "$repo_created" = "y" ]; then
    read -p "Enter your GitHub username: " github_username
    read -p "Enter repository name (e.g., urban-quest): " repo_name
    
    remote_url="https://github.com/$github_username/$repo_name.git"
    
    if git remote | grep -q "origin"; then
        echo "⚠️  Remote 'origin' already exists. Removing..."
        git remote remove origin
    fi
    
    git remote add origin "$remote_url"
    echo "✅ Remote added: $remote_url"
    echo ""
    
    git branch -M main
    echo "✅ Branch renamed to 'main'"
    echo ""
    
    echo "Step 6: Push to GitHub"
    echo "---------------------"
    echo "⚠️  You'll be prompted for credentials:"
    echo "   Username: Your GitHub username"
    echo "   Password: Your Personal Access Token (NOT your password!)"
    echo ""
    echo "Don't have a token? Generate one at:"
    echo "   https://github.com/settings/tokens"
    echo "   (Select 'repo' scope)"
    echo ""
    read -p "Ready to push? (y/n): " ready_push
    
    if [ "$ready_push" = "y" ]; then
        echo ""
        echo "Pushing to GitHub..."
        git push -u origin main
        
        if [ $? -eq 0 ]; then
            echo ""
            echo "🎉 SUCCESS! Your project is now on GitHub!"
            echo ""
            echo "View it at: https://github.com/$github_username/$repo_name"
            echo ""
            echo "Future updates:"
            echo "  git add ."
            echo "  git commit -m \"Your message\""
            echo "  git push"
        else
            echo ""
            echo "❌ Push failed. Common issues:"
            echo "  - Wrong credentials (use Personal Access Token, not password)"
            echo "  - Repository doesn't exist on GitHub"
            echo "  - Network issues"
            echo ""
            echo "Try again with: git push -u origin main"
        fi
    else
        echo "❌ Cancelled. Push manually with: git push -u origin main"
    fi
else
    echo "❌ Please create the repository on GitHub first, then run:"
    echo "   git remote add origin https://github.com/YOUR_USERNAME/REPO_NAME.git"
    echo "   git branch -M main"
    echo "   git push -u origin main"
fi

echo ""
echo "📚 For more details, see: GITHUB_SETUP_GUIDE.md"
