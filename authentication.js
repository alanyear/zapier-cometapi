const testAuth = async (z, bundle) => {
  console.log('认证测试开始');
  console.log('System Token:', bundle.authData.systemToken ? '已提供' : '未提供');
  console.log('API Key:', bundle.authData.apiKey ? '已提供' : '未提供');
  console.log('User ID:', bundle.authData.userId || '未提供');
  
  if (!bundle.authData.systemToken) {
    throw new Error('System Token 是必填的');
  }
  
  if (!bundle.authData.apiKey) {
    throw new Error('API Key 是必填的');
  }
  
  try {
    const response = await z.request({
      url: 'https://api.cometapi.com/api/user/self',
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${bundle.authData.systemToken}`,
        'New-API-User': bundle.authData.userId
      }
    });
    
    console.log('认证成功');
    return {
      id: response.data.id || bundle.authData.userId || 'test-user',
      name: response.data.name || `CometAPI User (${bundle.authData.userId})`
    };
  } catch (error) {
    console.log('认证失败，尝试备用验证:', error.message);
    
    try {
      const fallbackResponse = await z.request({
        url: 'https://api.cometapi.com/v1/models',
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${bundle.authData.systemToken}`,
          'New-API-User': bundle.authData.userId
        }
      });
      
      console.log('备用认证成功');
      return {
        id: bundle.authData.userId || 'verified-user',
        name: `CometAPI User (${bundle.authData.userId})`
      };
    } catch (fallbackError) {
      console.log('所有认证方式都失败');
      throw new Error(`认证失败: System Token 或网络问题 - ${error.message}`);
    }
  }
};

module.exports = {
  type: 'custom',
  fields: [
    {
      key: 'systemToken',
      label: 'System Token',
      type: 'password',
      required: true,
      helpText: 'Your CometAPI system token for authentication'
    },
    {
      key: 'apiKey',
      label: 'API Key',
      type: 'password',
      required: true,
      helpText: 'Your CometAPI key for making requests'
    },
    {
      key: 'userId',
      label: 'User ID',
      type: 'string',
      required: true,
      helpText: 'Your CometAPI user ID'
    }
  ],
  test: testAuth,
  connectionLabel: 'CometAPI - {{bundle.authData.userId}}'
};
