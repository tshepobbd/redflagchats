const path = require("path"),
  CopyWebpackPlugin = require("copy-webpack-plugin"),
  HtmlWebpackPlugin = require("html-webpack-plugin");

module.exports = {
  entry: {
    background: "./src/background/background.js",
    popup: "./src/popup/popup.jsx",
    tab: "./src/tab/tab.jsx",
    pricing: "./src/pricing/pricing.jsx",
  },
  mode: "development",
  devtool: "cheap-module-source-map",
  output: {
    filename: "[name].js",
    path: path.resolve(__dirname, "dist"),
    clean: true,
  },
  module: {
    rules: [
      {
        test: /\.(js|jsx)$/,
        exclude: /node_modules/,
        use: {
          loader: "babel-loader",
          options: {
            presets: ["@babel/preset-react"],
          },
        },
      },
      {
        // Content scripts don't need React, just basic JS
        test: /\.js$/,
        include: path.resolve(__dirname, "src/content"),
        use: {
          loader: "babel-loader",
          options: {
            presets: [],
          },
        },
      },
    ],
  },
  resolve: {
    extensions: [".js", ".jsx"],
  },
  plugins: [
    new HtmlWebpackPlugin({
      template: path.join(__dirname, "src", "popup", "popup.html"),
      filename: "popup.html",
      chunks: ["popup"],
    }),
    new HtmlWebpackPlugin({
      template: path.join(__dirname, "src", "tab", "tab.html"),
      filename: "tab.html",
      chunks: ["tab"],
    }),
    new HtmlWebpackPlugin({
      template: path.join(__dirname, "src", "pricing", "pricing.html"),
      filename: "pricing.html",
      chunks: ["pricing"],
    }),
    new CopyWebpackPlugin({
      patterns: [{ from: path.join(__dirname, "src", "public"), to: "." }],
    }),
  ],
};
