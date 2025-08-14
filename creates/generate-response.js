const sample = require('../samples/sample_chat_response');

const perform = async (z, bundle) => {
  console.log('Generate Response 开始执行');
  console.log('认证数据:', {
    hasSystemToken: !!bundle.authData?.systemToken,
    hasApiKey: !!bundle.authData?.apiKey,
    userId: bundle.authData?.userId
  });
  
  // 使用 API Key 作为请求的 Authorization
  const apiKey = bundle.authData?.apiKey;
  const systemToken = bundle.authData?.systemToken;
  const userId = bundle.authData?.userId;
  
  if (!apiKey) {
    console.log('API Key 缺失');
    return {
      id: `auth-error-${Date.now()}`,
      response: '错误：API Key 未配置。请检查连接设置中的 API Key。',
      model: bundle.inputData.model || 'gpt-3.5-turbo',
      prompt: bundle.inputData.prompt || '认证错误',
      usage: {},
      created: Date.now(),
      finish_reason: 'auth_error'
    };
  }
  
  if (bundle.meta && bundle.meta.isLoadingSample) {
    return sample;
  }
  
  try {
    if (!bundle.inputData.prompt) {
      throw new Error('Prompt 字段是必填的');
    }
    
    const messages = [];
    
    if (bundle.inputData.system_prompt && bundle.inputData.system_prompt.trim()) {
      messages.push({
        role: 'system',
        content: bundle.inputData.system_prompt.trim()
      });
    }
    
    messages.push({
      role: 'user',
      content: bundle.inputData.prompt
    });

    const requestBody = {
      model: bundle.inputData.model || 'gpt-3.5-turbo',
      messages: messages,
      max_tokens: parseInt(bundle.inputData.max_tokens) || 1000,
      temperature: parseFloat(bundle.inputData.temperature) || 0.7
    };

    console.log('发送API请求...');
    console.log('使用 API Key:', apiKey.substring(0, 8) + '...');
    console.log('使用 User ID:', userId || 'default');
    
    // 手动构建所有必要的头部
    const headers = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`  // 使用 API Key 而不是 systemToken
    };
    
    // 添加用户ID头部（如果有）
    if (userId) {
      headers['New-API-User'] = userId;
    }
    
    console.log('请求头部:', JSON.stringify(headers, null, 2));
    
    const response = await z.request({
      method: 'POST',
      url: 'https://api.cometapi.com/v1/chat/completions',
      headers: headers,
      body: requestBody
    });

    console.log('API响应成功');
    return {
      id: response.data.id || `resp-${Date.now()}`,
      response: response.data.choices[0].message.content,
      model: response.data.model,
      prompt: bundle.inputData.prompt,
      usage: response.data.usage || {},
      created: response.data.created || Date.now(),
      finish_reason: response.data.choices[0].finish_reason || 'stop'
    };
    
  } catch (error) {
    console.log('API请求失败:', error.message);
    console.log('错误详情:', error);
    
    let errorMessage = `API请求失败: ${error.message}`;
    if (error.status === 401) {
      errorMessage = 'API Key 无效或已过期，请检查您的 API Key';
    } else if (error.status === 403) {
      errorMessage = 'API Key 没有访问权限，请检查您的账户设置';
    } else if (error.status === 400) {
      errorMessage = '请求参数错误，请检查输入的参数';
    }
    
    return {
      id: `error-${Date.now()}`,
      response: errorMessage,
      model: bundle.inputData.model || 'gpt-3.5-turbo',
      prompt: bundle.inputData.prompt || '错误测试',
      usage: {},
      created: Date.now(),
      finish_reason: 'error'
    };
  }
};

module.exports = {
  key: 'generateResponse',
  noun: 'Response',
  
  display: {
    label: 'Generate AI Response',
    description: 'Generate AI response using CometAPI'
  },
  
  operation: {
    inputFields: [
      {
        key: 'system_prompt',
        label: 'System Prompt',
        type: 'text',
        required: false,
        helpText: 'Optional system instructions to guide the AI behavior'
      },
      {
        key: 'prompt',
        label: 'Prompt',
        type: 'text',
        required: true,
        helpText: 'The user message or question for the AI'
      },
      {
        key: 'model',
        label: 'Model',
        type: 'string',
        required: false,
        default: 'gpt-3.5-turbo',
        helpText: 'Select the AI model to use'
      },
      {
        key: 'max_tokens',
        label: 'Max Tokens',
        type: 'integer',
        required: false,
        default: '1000',
        helpText: 'Maximum response length (optional)'
      },
      {
        key: 'temperature',
        label: 'Temperature',
        type: 'number',
        required: false,
        default: '0.7',
        helpText: 'Response creativity (0.0-2.0, optional)'
      }
    ],
    
    perform: perform,
    sample: sample
  }
};
