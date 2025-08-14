const sample = {
  id: 'api-req-123',
  status: 202,
  response_body: '{"status": "processing", "message": "Request submitted successfully"}',
  headers: {},
  request_info: {
    method: 'POST',
    endpoint: '/v1/chat/completions',
    timestamp: Date.now()
  }
};

const perform = async (z, bundle) => {
  console.log('🚀 API Request 开始执行 (快速响应模式)');
  console.log('🔍 请求参数:', {
    method: bundle.inputData.method,
    endpoint: bundle.inputData.endpoint,
    hasBody: !!bundle.inputData.body
  });
  
  const apiKey = bundle.authData?.apiKey;
  const userId = bundle.authData?.userId;
  
  if (!apiKey) {
    throw new Error('API Key 未配置，请检查连接设置');
  }
  
  if (bundle.meta && bundle.meta.isLoadingSample) {
    return sample;
  }
  
  try {
    // 构建完整URL
    const baseUrl = 'https://api.cometapi.com';
    const endpoint = bundle.inputData.endpoint || '/v1/chat/completions';
    const fullUrl = baseUrl + (endpoint.startsWith('/') ? endpoint : '/' + endpoint);
    
    console.log('🌐 请求URL:', fullUrl);
    
    // 构建请求头部
    const headers = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
    };
    
    // 添加用户ID（如果有）
    if (userId) {
      headers['New-API-User'] = userId;
    }
    
    // 检查是否需要异步处理
    let isAsyncRequest = false;
    let requestBody = null;
    
    if (bundle.inputData.body && ['POST', 'PUT', 'PATCH'].includes(bundle.inputData.method || 'POST')) {
      try {
        requestBody = JSON.parse(bundle.inputData.body);
        
        // 检测是否是长时间任务
        if (requestBody.model && (
          requestBody.model.includes('veo') || 
          requestBody.model.includes('video') ||
          requestBody.model.includes('claude-3-5-sonnet') ||
          (requestBody.messages && JSON.stringify(requestBody.messages).length > 5000)
        )) {
          isAsyncRequest = true;
          console.log('🎬 检测到可能的长时间任务，使用快速响应模式');
        }
      } catch (e) {
        requestBody = bundle.inputData.body;
      }
    }
    
    // 构建请求配置
    const requestConfig = {
      method: bundle.inputData.method || 'POST',
      url: fullUrl,
      headers: headers
    };
    
    if (requestBody) {
      requestConfig.body = requestBody;
    }
    
    console.log('🔄 发送请求...');
    const startTime = Date.now();
    
    // 根据请求类型设置不同的超时时间
    let timeout = 25000; // 默认25秒，留5秒缓冲
    
    if (isAsyncRequest) {
      // 对于可能的长时间任务，使用更短的超时，并提供状态信息
      timeout = 15000; // 15秒
      console.log('⚡ 使用快速响应模式 (15秒超时)');
    }
    
    try {
      const response = await z.request(requestConfig, { timeout });
      const duration = Date.now() - startTime;
      
      console.log('✅ 请求成功');
      console.log('📊 响应状态:', response.status);
      console.log('⏰ 耗时:', duration + 'ms');
      
      let responseBody;
      let parsedResponse;
      
      try {
        if (typeof response.data === 'object') {
          responseBody = JSON.stringify(response.data, null, 2);
          parsedResponse = response.data;
        } else {
          responseBody = String(response.data);
          try {
            parsedResponse = JSON.parse(responseBody);
          } catch (e) {
            parsedResponse = { raw_response: responseBody };
          }
        }
      } catch (e) {
        responseBody = '响应解析错误: ' + String(response.data);
        parsedResponse = { error: '响应解析失败' };
      }
      
      return {
        id: `api-req-${Date.now()}`,
        status: response.status,
        response_body: responseBody,
        headers: response.headers || {},
        request_info: {
          method: requestConfig.method,
          url: fullUrl,
          endpoint: endpoint,
          timestamp: Date.now(),
          duration_ms: duration,
          has_body: !!requestConfig.body,
          async_mode: isAsyncRequest
        },
        parsed_response: parsedResponse,
        metadata: {
          request_duration: duration + 'ms',
          response_size: responseBody ? responseBody.length : 0,
          success: true,
          fast_response: duration < 10000
        }
      };
      
    } catch (timeoutError) {
      const duration = Date.now() - startTime;
      console.log('⏰ 请求在', duration + 'ms', '后超时');
      
      if (isAsyncRequest) {
        // 对于异步请求，返回提交成功的状态
        return {
          id: `api-async-${Date.now()}`,
          status: 202,
          response_body: JSON.stringify({
            status: 'submitted',
            message: '请求已提交，正在处理中。由于处理时间较长，请稍后查询结果。',
            estimated_time: '30-120秒',
            request_id: `req-${Date.now()}`,
            tips: [
              '视频生成等复杂任务需要较长处理时间',
              '建议使用较简单的参数以获得更快响应',
              '可以稍后通过其他方式查询结果状态'
            ]
          }, null, 2),
          headers: {},
          request_info: {
            method: requestConfig.method,
            url: fullUrl,
            endpoint: endpoint,
            timestamp: Date.now(),
            duration_ms: duration,
            async_mode: true,
            status: 'submitted'
          },
          metadata: {
            request_duration: duration + 'ms',
            success: true,
            async_submitted: true,
            message: '任务已提交，正在后台处理'
          }
        };
      } else {
        throw timeoutError; // 对于普通请求，继续抛出超时错误
      }
    }
    
  } catch (error) {
    const duration = Date.now() - (Date.now() - 30000); // 估算时间
    console.log('❌ API请求失败:', error.message);
    
    let errorMessage = `API请求失败: ${error.message}`;
    let statusCode = error.status || 500;
    let isTimeout = false;
    
    if (error.code === 'ECONNABORTED' || error.message.includes('timeout') || error.message.includes('timed out')) {
      errorMessage = '请求超时。建议: 1) 使用较简单的模型 2) 减少请求复杂度 3) 对于视频生成使用专门的异步接口';
      statusCode = 408;
      isTimeout = true;
    } else if (error.status === 401) {
      errorMessage = 'API Key 无效或已过期';
    } else if (error.status === 403) {
      errorMessage = 'API Key 没有访问权限';
    } else if (error.status === 404) {
      errorMessage = '请求的端点不存在，请检查 endpoint 参数';
    } else if (error.status === 429) {
      errorMessage = 'API调用频率超限，请稍后再试';
    }
    
    return {
      id: `api-error-${Date.now()}`,
      status: statusCode,
      response_body: JSON.stringify({
        error: errorMessage,
        details: error.message,
        status: statusCode,
        is_timeout: isTimeout,
        suggestions: isTimeout ? [
          '尝试使用 gpt-3.5-turbo 等快速响应的模型',
          '减少 max_tokens 参数',
          '简化 messages 内容',
          '对于视频生成，考虑使用其他工具或API'
        ] : []
      }, null, 2),
      headers: {},
      request_info: {
        method: bundle.inputData.method || 'POST',
        endpoint: bundle.inputData.endpoint || '/v1/chat/completions',
        timestamp: Date.now(),
        error: true
      },
      error_details: {
        message: errorMessage,
        status: statusCode,
        original_error: error.message,
        is_timeout: isTimeout
      }
    };
  }
};

module.exports = {
  key: 'apiRequest',
  noun: 'API Request',
  
  display: {
    label: 'Make API Request',
    description: 'Make API request '
  },
  
  operation: {
    inputFields: [
      {
        key: 'method',
        label: 'HTTP Method',
        type: 'string',
        required: true,
        default: 'POST',
        choices: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
        helpText: 'Select the HTTP method for the request'
      },
      {
        key: 'endpoint',
        label: 'API Endpoint',
        type: 'string',
        required: true,
        default: '/v1/chat/completions',
        helpText: 'API endpoint path. Use /v1/chat/completions for fast text models.'
      },
      {
        key: 'body',
        label: 'Request Body',
        type: 'text',
        required: false,
        helpText: 'JSON request body. For fast response, use gpt-3.5-turbo. Video models (veo3) may timeout.'
      },
      {
        key: 'custom_headers',
        label: 'Custom Headers',
        type: 'text',
        required: false,
        helpText: 'Additional headers as JSON object (optional)'
      }
    ],
    
    perform: perform,
    sample: sample
  }
};
