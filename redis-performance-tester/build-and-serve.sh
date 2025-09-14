#!/bin/bash

echo "🚀 Building and serving Redis Performance Tester..."

# Build frontend with webpack instead of vite
cd client

# Create a simple webpack config for building
cat > webpack.config.js <<'EOF'
const path = require('path');
const HtmlWebpackPlugin = require('html-webpack-plugin');

module.exports = {
  entry: './src/main.jsx',
  output: {
    path: path.resolve(__dirname, 'build'),
    filename: 'bundle.js',
  },
  module: {
    rules: [
      {
        test: /\.(js|jsx)$/,
        exclude: /node_modules/,
        use: {
          loader: 'babel-loader',
          options: {
            presets: ['@babel/preset-react']
          }
        }
      },
      {
        test: /\.css$/,
        use: ['style-loader', 'css-loader']
      }
    ]
  },
  resolve: {
    extensions: ['.js', '.jsx']
  },
  plugins: [
    new HtmlWebpackPlugin({
      template: './index.html'
    })
  ]
};
EOF

# Install webpack dependencies
npm install --save-dev webpack webpack-cli html-webpack-plugin babel-loader @babel/core @babel/preset-react style-loader css-loader

# Build the frontend
npx webpack --mode production

echo "✅ Frontend built successfully!"
echo "🌐 Access the application at http://localhost:5000"
echo ""
echo "📝 Note: The application is served through the backend server on port 5000"
