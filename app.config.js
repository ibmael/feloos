module.exports = ({ config }) => ({
  ...config,
  extra: { ...config.extra, bankSms: process.env.FELOOS_BANK_SMS === '1' },
});
