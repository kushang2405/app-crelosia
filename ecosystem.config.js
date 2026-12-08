module.exports = {
  apps: [
    {
      name: 'crelosia-api',
      script: 'server/server.js',
      cwd: __dirname,
      env: {
        NODE_ENV: 'production',
        API_PORT: 3007,
      },
    },
    {
      name: 'crelosia-web',
      script: 'node_modules/next/dist/bin/next',
      args: 'start -p 3006',
      cwd: __dirname,
      env: {
        NODE_ENV: 'production',
        PORT: 3006,
        API_PORT: 3007,
        API_TARGET: 'http://127.0.0.1:3007',
      },
    },
  ],
};
