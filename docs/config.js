(function () {
  // InsurFi has not been deployed. Keep addresses empty until a deployment
  // transaction is confirmed and the contract address has been independently verified.
  const q = new URLSearchParams(window.location.search);
  const net = String(q.get('net') || 'testnet').toLowerCase();

  const TESTNET = {
    INSUR_ADDRESS: '',
    INSUR_SYMBOL: 'INSUR',
    INSUR_CHAIN_ID: 97,
    INSUR_CHAIN_NAME: 'BSC Testnet',
    INSUR_RPC_URL: 'https://bsc-testnet-rpc.publicnode.com',
    INSUR_EXPLORER: 'https://testnet.bscscan.com',
    INSUR_NATIVE_SYMBOL: 'tBNB',
    INSUR_OWNER: '',
    BSCSCAN_API_KEY: ''
  };

  const MAINNET = {
    INSUR_ADDRESS: '',
    INSUR_SYMBOL: 'INSUR',
    INSUR_CHAIN_ID: 56,
    INSUR_CHAIN_NAME: 'BNB Smart Chain',
    INSUR_RPC_URL: 'https://bsc-dataseed.binance.org',
    INSUR_EXPLORER: 'https://bscscan.com',
    INSUR_NATIVE_SYMBOL: 'BNB',
    INSUR_OWNER: '',
    BSCSCAN_API_KEY: ''
  };

  Object.assign(window, net === 'mainnet' ? MAINNET : TESTNET);
  window.INSUR_DEPLOYED = Boolean(window.INSUR_ADDRESS);
})();