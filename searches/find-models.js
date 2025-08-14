const sample = require('../samples/sample_models');

const perform = async (z, bundle) => {
  if (bundle.meta.isLoadingSample || bundle.meta.isFillingDynamicDropdown) {
    return [sample];
  }
  
  const response = await z.request({
    method: 'GET',
    url: 'https://api.cometapi.com/v1/models'
  });

  let models = response.data?.data || response.data || [];
  
  if (bundle.inputData.search) {
    const searchTerm = bundle.inputData.search.toLowerCase();
    models = models.filter(model => 
      (model.id && model.id.toLowerCase().includes(searchTerm)) ||
      (model.name && model.name.toLowerCase().includes(searchTerm))
    );
  }

  return models.map(model => ({
    id: model.id,
    name: model.name || model.id,
    provider: model.owned_by || model.provider || 'unknown',
    type: model.type || 'text'
  }));
};

module.exports = {
  key: 'findModels',
  noun: 'Model',
  
  display: {
    label: 'Find Models',
    description: 'Search available AI models'
  },
  
  operation: {
    inputFields: [
      {
        key: 'search',
        label: 'Search',
        required: false,
        type: 'string',
        helpText: 'Search models by name or ID'
      }
    ],
    
    perform: perform,
    sample: sample
  }
};
