// /frontend/webpack.config.js
const path = require('path');
const webpack = require('webpack');

// `webpack --mode production` (npm run build) makes a minified build with
// React's production mode; `--mode development` (npm run buildW) keeps
// source maps and React's development checks for local work.
module.exports = (_env, argv) => {
  const isProduction = argv.mode === 'production';

  return {
    mode: isProduction ? 'production' : 'development',
    entry: './src/index.tsx',

    output: {
      filename: 'bundle.js',
      path: path.resolve(__dirname, '../backend/public/build'),
      publicPath: '/build/', // served from backend as /public/build
      clean: true,
    },

    // No source maps in production: smaller output, and source isn't published.
    devtool: isProduction ? false : 'source-map',
    target: 'web',

    // The bundle is ~1.8 MB minified (MUI + Google Maps); don't warn about it on every build.
    performance: { hints: false },

    resolve: {
      extensions: ['.ts', '.tsx', '.js', '.json', '.css'],
    },

    module: {
      rules: [
        {
          test: /\.tsx?$/,
          use: [{ loader: 'ts-loader' }],
          exclude: /node_modules/,
        },
        // Use asset modules instead of file-loader
        {
          test: /\.(png|jpe?g|svg|gif)$/i,
          type: 'asset/resource',
          generator: {
            filename: 'images/[hash]-[name][ext]',
          },
        },
        {
          test: /\.css$/i,
          use: ['style-loader', 'css-loader'],
        },
        // Ensure source maps from deps get processed (development only)
        ...(isProduction
          ? []
          : [{ enforce: 'pre', test: /\.js$/, loader: 'source-map-loader' }]),
      ],
    },

    // webpack sets process.env.NODE_ENV from `mode`, so React picks its
    // production or development build automatically.

    plugins: [
      // Log rebuild completion time
      new webpack.ProgressPlugin((percentage) => {
        if (percentage === 1) {
          console.log(`\x1b[32m[Webpack Build Complete]\x1b[0m ${new Date().toLocaleString()}`);
        }
      }),
    ],
  };
};
