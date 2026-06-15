/**
 * @group unit
 */

// jest.mock is hoisted before all imports.
// The factory provides a default resolved value so configPromise (which fires at
// module-init time) succeeds. __mockSend is exposed so tests can reconfigure it.
jest.mock('@aws-sdk/client-ssm', () => {
  const mockFn = jest.fn().mockResolvedValue({
    Parameter: { Value: '{"featureFlag":true,"version":"default"}' },
  });
  return {
    SSMClient: jest.fn().mockImplementation(() => ({ send: mockFn })),
    GetParameterCommand: jest.fn().mockImplementation((input: unknown) => input),
    __mockSend: mockFn,
  };
});

// Retrieve the shared mock function AFTER jest.mock has run
const { __mockSend: mockSend } = jest.requireMock('@aws-sdk/client-ssm') as {
  __mockSend: jest.Mock;
};

// configPromise fires here using the mocked client (default response above)
import { _clearConfigCacheForTesting, getConfig } from '../../src/services/ssm';

beforeEach(() => {
  mockSend.mockReset();
  // Restore a valid default so tests that don't override it still work
  mockSend.mockResolvedValue({
    Parameter: { Value: '{"featureFlag":true,"version":"default"}' },
  });
  _clearConfigCacheForTesting();
});

describe('SSM service', () => {
  it('fetches and parses the SSM parameter', async () => {
    mockSend.mockResolvedValueOnce({
      Parameter: { Value: '{"featureFlag":true,"version":"test"}' },
    });
    const config = await getConfig();
    expect(config).toEqual({ featureFlag: true, version: 'test' });
  });

  it('returns cached value on second call without hitting SSM again', async () => {
    await getConfig();
    mockSend.mockReset();
    await getConfig();
    expect(mockSend).not.toHaveBeenCalled();
  });

  it('throws when the parameter value is missing', async () => {
    mockSend.mockResolvedValueOnce({ Parameter: {} });
    await expect(getConfig()).rejects.toThrow('not found or has no value');
  });
});
