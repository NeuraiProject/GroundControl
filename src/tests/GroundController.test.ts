import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { DataSource } from "typeorm";
import { Request, Response, NextFunction } from "express";

// Mock TypeORM entities
vi.mock("../entity/TokenToAddress", () => ({
  TokenToAddress: class TokenToAddress {},
}));
vi.mock("../entity/TokenToTxid", () => ({
  TokenToTxid: class TokenToTxid {},
}));
vi.mock("../entity/TokenConfiguration", () => ({
  TokenConfiguration: class TokenConfiguration {
    id!: number;
    token!: string;
    os!: string;
    level_all: boolean = true;
    level_transactions: boolean = true;
    level_price: boolean = true;
    level_news: boolean = true;
    level_tips: boolean = true;
    lang: string = "en";
    app_version: string = "1.0.0";
    created!: Date;
    last_online: Date = new Date();
  },
}));
vi.mock("../entity/SendQueue", () => ({
  SendQueue: class SendQueue {},
}));
vi.mock("../entity/PushLog", () => ({
  PushLog: class PushLog {},
}));
vi.mock("../entity/KeyValue", () => ({
  KeyValue: class KeyValue {},
}));

// Mock data-source to prevent initialization
const mockConnection = {
  getRepository: vi.fn().mockReturnValue({}),
  createQueryBuilder: vi.fn().mockReturnValue({
    delete: vi.fn().mockReturnValue({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          execute: vi.fn().mockResolvedValue({}),
        }),
      }),
    }),
    where: vi.fn().mockReturnThis(),
    execute: vi.fn().mockResolvedValue({}),
  }),
  query: vi.fn().mockResolvedValue([]),
};

vi.mock("../data-source", () => ({
  default: {
    initialize: vi.fn().mockResolvedValue(mockConnection),
  },
}));

// Mock crypto module using a factory function to ensure fresh instances
vi.mock("crypto", () => ({
  createHash: vi.fn().mockReturnValue({
    update: vi.fn().mockReturnThis(),
    digest: vi.fn().mockReturnValue("6c60f404f8167a38fc70eaf8c17cd92e60f96e3f9dd9b6b5d3b9b5d5c5b5a5a5"),
  }),
  randomBytes: vi.fn(),
}));

// Mock dotenv
vi.mock("dotenv", () => ({
  config: vi.fn(),
}));

// Mock require to prevent package.json access during module initialization
vi.mock("../../package.json", () => ({
  name: "groundcontrol",
  description: "GroundControl push server API",
  version: "3.0.1",
}));

// Mock global functions to prevent module initialization issues
global.setInterval = vi.fn() as any;
global.console = {
  ...console,
  log: vi.fn(),
  error: vi.fn(),
};

// Mock environment variables
const originalEnv = { ...process.env };

describe("GroundController", () => {
  let mockDataSource: DataSource;
  let mockRepository: any;
  let mockQueryBuilder: any;
  let mockKeyValueRepository: any;
  let groundController: any;
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let mockNext: NextFunction;

  beforeEach(async () => {
    // Reset mocks
    vi.clearAllMocks();

    // Set up require mock to return the mocked crypto module
    (global as any).require = vi.fn().mockImplementation((module: string) => {
      if (module === "crypto") {
        return {
          createHash: vi.fn().mockReturnValue({
            update: vi.fn().mockReturnThis(),
            digest: vi.fn().mockReturnValue("6c60f404f8167a38fc70eaf8c17cd92e60f96e3f9dd9b6b5d3b9b5d5c5b5a5a5"),
          }),
        };
      }
      const originalRequire = require;
      return originalRequire(module);
    });

    // Set up environment variables
    process.env.JAWSDB_MARIA_URL = "mock-db-url";
    process.env.GOOGLE_KEY_FILE = "mock-google-key";
    process.env.APNS_P8 = "mock-apns-p8";
    process.env.APNS_TOPIC = "com.mock.app";
    process.env.APPLE_TEAM_ID = "MOCK_TEAM_ID";
    process.env.APNS_P8_KID = "MOCK_KEY_ID";
    process.env.GOOGLE_PROJECT_ID = "mock-project-id";

    // Mock QueryBuilder
    mockQueryBuilder = {
      delete: vi.fn().mockReturnThis(),
      insert: vi.fn().mockReturnThis(),
      into: vi.fn().mockReturnThis(),
      values: vi.fn().mockReturnThis(),
      orIgnore: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      execute: vi.fn().mockResolvedValue({}),
      getCount: vi.fn().mockResolvedValue(10),
    };

    mockKeyValueRepository = {
      findOneBy: vi.fn().mockResolvedValue({ key: "INSTANCE_ID", value: "existing-instance-id" }),
      createQueryBuilder: vi.fn().mockReturnValue(mockQueryBuilder),
    };

    // Mock Repository
    mockRepository = {
      save: vi.fn().mockResolvedValue({}),
      find: vi.fn().mockResolvedValue([]),
      findOneBy: vi.fn().mockResolvedValue(null),
      remove: vi.fn().mockResolvedValue({}),
      count: vi.fn().mockResolvedValue(5),
      createQueryBuilder: vi.fn().mockReturnValue(mockQueryBuilder),
    };

    // Mock DataSource
    mockDataSource = {
      getRepository: vi.fn().mockReturnValue(mockRepository),
      createQueryBuilder: vi.fn().mockReturnValue(mockQueryBuilder),
      query: vi.fn().mockResolvedValue([]),
    } as any;

    // Mock Express objects
    mockResponse = {
      status: vi.fn().mockReturnThis(),
      send: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis(),
    };
    mockNext = vi.fn();

    // Dynamically import GroundController after setting up environment
    const { GroundController } = await import("../controller/GroundController");
    groundController = new GroundController((mockConnection as unknown) as DataSource);

    // Mock the connection property by directly setting repositories
    (groundController as any)._tokenToAddressRepository = mockRepository;
    (groundController as any)._tokenToTxidRepository = mockRepository;
    (groundController as any)._tokenConfigurationRepository = mockRepository;
    (groundController as any)._sendQueueRepository = mockRepository;
    (groundController as any)._keyValueRepository = mockKeyValueRepository;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    process.env = { ...originalEnv };
  });

  describe("Repository getters", () => {
    it("should return tokenToAddressRepository", () => {
      const repo = groundController.tokenToAddressRepository;
      expect(repo).toBeDefined();
      expect(repo).toBe(mockRepository);
    });

    it("should return tokenToTxidRepository", () => {
      const repo = groundController.tokenToTxidRepository;
      expect(repo).toBeDefined();
      expect(repo).toBe(mockRepository);
    });

    it("should return tokenConfigurationRepository", () => {
      const repo = groundController.tokenConfigurationRepository;
      expect(repo).toBeDefined();
      expect(repo).toBe(mockRepository);
    });

    it("should return sendQueueRepository", () => {
      const repo = groundController.sendQueueRepository;
      expect(repo).toBeDefined();
      expect(repo).toBe(mockRepository);
    });
  });

  describe("majorTomToGroundControl", () => {
    beforeEach(() => {
      mockRequest = {
        body: {
          token: "test-token",
          os: "ios",
          chain: "mainnet",
          addresses: ["nq1qexampleneuraiaddress0000000000000000000"],
          txids: ["txid123"],
        },
      };
    });

    it.each(["xsel534c4131", "xsview1", "xsaudit1"])("rejects a mixed batch containing %s without writing it", async (prefix) => {
      const secret = prefix + "a".repeat(410);
      mockRequest.body.addresses.push(secret);
      await groundController.majorTomToGroundControl(mockRequest, mockResponse, mockNext);
      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.send).toHaveBeenCalledWith("Use transparent addresses or public transaction IDs only");
      expect(mockQueryBuilder.values).not.toHaveBeenCalled();
      mockRequest.body.addresses = [];
      mockRequest.body.txids = [secret];
      await groundController.unsubscribe(mockRequest, mockResponse, mockNext);
      expect(mockRepository.findOneBy).not.toHaveBeenCalled();
    });

    it("should save addresses and txids with one INSERT IGNORE each", async () => {
      await groundController.majorTomToGroundControl(mockRequest, mockResponse, mockNext);

      expect(mockQueryBuilder.values).toHaveBeenCalledTimes(2);
      expect(mockQueryBuilder.values).toHaveBeenCalledWith([
        {
          address: "nq1qexampleneuraiaddress0000000000000000000",
          token: "test-token",
          os: "ios",
          chain: "mainnet",
        },
      ]);
      expect(mockQueryBuilder.values).toHaveBeenCalledWith([
        {
          txid: "txid123",
          token: "test-token",
          os: "ios",
          chain: "mainnet",
        },
      ]);
      expect(mockQueryBuilder.orIgnore).toHaveBeenCalledTimes(2);
      expect(mockQueryBuilder.execute).toHaveBeenCalledTimes(2);
      expect(mockResponse.status).toHaveBeenCalledWith(201);
      expect(mockResponse.send).toHaveBeenCalledWith("");
    });

    it("should drop duplicate and non-string entries", async () => {
      mockRequest.body.addresses = ["addr1", "addr2", "addr1", 42];
      mockRequest.body.txids = [];

      await groundController.majorTomToGroundControl(mockRequest, mockResponse, mockNext);

      expect(mockQueryBuilder.values).toHaveBeenCalledTimes(1);
      expect(mockQueryBuilder.values.mock.calls[0][0].map((row) => row.address)).toEqual(["addr1", "addr2"]);
    });

    it("should report a database error so the wallet retries later", async () => {
      mockQueryBuilder.execute.mockRejectedValueOnce(new Error("db down"));

      await groundController.majorTomToGroundControl(mockRequest, mockResponse, mockNext);

      expect(mockResponse.status).toHaveBeenCalledWith(500);
    });

    it("should reject missing chain", async () => {
      mockRequest.body.chain = undefined;
      await groundController.majorTomToGroundControl(mockRequest, mockResponse, mockNext);
      expect(mockResponse.status).toHaveBeenCalledWith(400);
    });

    it("should reject invalid chain", async () => {
      mockRequest.body.chain = "regtest";
      await groundController.majorTomToGroundControl(mockRequest, mockResponse, mockNext);
      expect(mockResponse.status).toHaveBeenCalledWith(400);
    });

    it("should handle missing token", async () => {
      mockRequest.body.token = undefined;

      await groundController.majorTomToGroundControl(mockRequest, mockResponse, mockNext);

      expect(mockResponse.status).toHaveBeenCalledWith(500);
      expect(mockResponse.send).toHaveBeenCalledWith("token not provided");
    });

    it("should handle missing os", async () => {
      mockRequest.body.os = undefined;

      await groundController.majorTomToGroundControl(mockRequest, mockResponse, mockNext);

      expect(mockResponse.status).toHaveBeenCalledWith(500);
      expect(mockResponse.send).toHaveBeenCalledWith("token not provided");
    });

    it("should skip ignored addresses", async () => {
      // Re-mock ADDRESS_IGNORE_LIST to verify the ignore behavior — the Neurai
      // fork ships with an empty list (BlueWallet's 81 BTC addresses don't
      // apply), so we inject one for the test.
      const ignored = "ignored_address_for_testing";
      const ignoreListMod = await import("../address-ignore-list");
      (ignoreListMod.ADDRESS_IGNORE_LIST as string[]).push(ignored);
      try {
        mockRequest.body.addresses = [ignored];

        await groundController.majorTomToGroundControl(mockRequest, mockResponse, mockNext);

        expect(mockQueryBuilder.values).toHaveBeenCalledTimes(1); // Only txid, not address
        expect(mockQueryBuilder.values.mock.calls[0][0][0]).toHaveProperty("txid", "txid123");
        expect(mockResponse.status).toHaveBeenCalledWith(201);
      } finally {
        ignoreListMod.ADDRESS_IGNORE_LIST.length = 0;
      }
    });

    it("should handle empty arrays gracefully", async () => {
      mockRequest.body.addresses = [];
      mockRequest.body.txids = [];

      await groundController.majorTomToGroundControl(mockRequest, mockResponse, mockNext);

      expect(mockQueryBuilder.insert).not.toHaveBeenCalled();
      expect(mockResponse.status).toHaveBeenCalledWith(201);
    });

    it("should handle missing arrays by defaulting to empty arrays", async () => {
      mockRequest.body.addresses = undefined;
      mockRequest.body.txids = undefined;

      await groundController.majorTomToGroundControl(mockRequest, mockResponse, mockNext);

      expect(mockQueryBuilder.insert).not.toHaveBeenCalled();
      expect(mockResponse.status).toHaveBeenCalledWith(201);
    });
  });

  describe("unsubscribe", () => {
    beforeEach(() => {
      mockRequest = {
        body: {
          token: "test-token",
          os: "ios",
          chain: "mainnet",
          addresses: ["nq1qexampleneuraiaddress0000000000000000000"],
          txids: ["txid123"],
        },
      };
    });

    it("should remove addresses and txids successfully", async () => {
      const mockAddressRecord = { id: 1, address: "nq1qexampleneuraiaddress0000000000000000000" };
      const mockTxidRecord = { id: 3, txid: "txid123" };

      mockRepository.findOneBy.mockResolvedValueOnce(mockAddressRecord).mockResolvedValueOnce(mockTxidRecord);

      await groundController.unsubscribe(mockRequest, mockResponse, mockNext);

      expect(mockRepository.findOneBy).toHaveBeenCalledTimes(2);
      expect(mockRepository.remove).toHaveBeenCalledTimes(2);
      expect(mockRepository.remove).toHaveBeenCalledWith(mockAddressRecord);
      expect(mockRepository.remove).toHaveBeenCalledWith(mockTxidRecord);
      expect(mockResponse.status).toHaveBeenCalledWith(201);
    });

    it("should handle missing token", async () => {
      mockRequest.body.token = undefined;

      await groundController.unsubscribe(mockRequest, mockResponse, mockNext);

      expect(mockResponse.status).toHaveBeenCalledWith(500);
      expect(mockResponse.send).toHaveBeenCalledWith("token not provided");
    });

    it("should handle records not found gracefully", async () => {
      mockRepository.findOneBy.mockResolvedValue(null);

      await groundController.unsubscribe(mockRequest, mockResponse, mockNext);

      expect(mockRepository.findOneBy).toHaveBeenCalledTimes(2);
      expect(mockRepository.remove).toHaveBeenCalledTimes(2);
      expect(mockRepository.remove).toHaveBeenCalledWith(null);
      expect(mockResponse.status).toHaveBeenCalledWith(201);
    });
  });

  // Lightning support removed in the Neurai fork; tests intentionally dropped.

  describe("ping", () => {
    it("should test ping method structure", async () => {
      // The ping method uses a global connection variable that's difficult to mock
      // For now, we'll test that the method exists and has the right structure
      expect(typeof groundController.ping).toBe("function");
      expect(groundController.ping.length).toBe(3); // request, response, next parameters
    });
  });

  describe("setTokenConfiguration", () => {
    beforeEach(() => {
      mockRequest = {
        body: {
          token: "test-token",
          os: "ios",
          level_all: false,
          level_transactions: true,
          level_price: false,
          level_news: true,
          level_tips: false,
          lang: "es",
          app_version: "2.0.0",
        },
      };
    });

    it("should update existing token configuration", async () => {
      const existingConfig = {
        token: "test-token",
        os: "ios",
        level_all: true,
        level_transactions: false,
        level_price: true,
        level_news: false,
        level_tips: true,
        lang: "en",
        app_version: "1.0.0",
      };
      mockRepository.findOneBy.mockResolvedValue(existingConfig);

      await groundController.setTokenConfiguration(mockRequest, mockResponse, mockNext);

      expect(mockRepository.findOneBy).toHaveBeenCalledWith({
        token: "test-token",
        os: "ios",
      });
      expect(existingConfig.level_all).toBe(false);
      expect(existingConfig.level_transactions).toBe(true);
      expect(existingConfig.lang).toBe("es");
      expect(existingConfig.app_version).toBe("2.0.0");
      expect(mockRepository.save).toHaveBeenCalledWith(existingConfig);
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({ instance_id: "existing-instance-id" });
    });

    it("should create new token configuration if not found", async () => {
      mockRepository.findOneBy.mockResolvedValue(null);

      await groundController.setTokenConfiguration(mockRequest, mockResponse, mockNext);

      expect(mockRepository.save).toHaveBeenCalled();
      expect(mockResponse.status).toHaveBeenCalledWith(200);
    });
  });

  describe("getInstanceId", () => {
    it("should return the stored id", async () => {
      expect(await groundController.getInstanceId()).toBe("existing-instance-id");
      expect(mockQueryBuilder.insert).not.toHaveBeenCalled();
    });

    it("should create an id on first use, keeping one a concurrent request may have stored", async () => {
      const crypto = await import("crypto");
      vi.mocked(crypto.randomBytes).mockReturnValue(Buffer.from("00112233445566778899aabbccddeeff", "hex") as any);
      mockKeyValueRepository.findOneBy.mockResolvedValueOnce(null).mockResolvedValueOnce({ key: "INSTANCE_ID", value: "00112233445566778899aabbccddeeff" });

      expect(await groundController.getInstanceId()).toBe("00112233445566778899aabbccddeeff");
      expect(mockQueryBuilder.values).toHaveBeenCalledWith({ key: "INSTANCE_ID", value: "00112233445566778899aabbccddeeff" });
      expect(mockQueryBuilder.orIgnore).toHaveBeenCalled();
    });
  });

  describe("enqueue", () => {
    it("should enqueue notification data", async () => {
      mockRequest = {
        body: {
          type: 1,
          token: "test-token",
          message: "Test notification",
        },
      };

      await groundController.enqueue(mockRequest, mockResponse, mockNext);

      expect(mockRepository.save).toHaveBeenCalledWith({
        data: JSON.stringify(mockRequest.body),
      });
      expect(mockResponse.status).toHaveBeenCalledWith(200);
    });
  });

  describe("getTokenConfiguration", () => {
    beforeEach(() => {
      mockRequest = {
        body: {
          token: "test-token",
          os: "ios",
        },
      };
    });

    it("should return existing token configuration", async () => {
      const existingConfig = {
        level_all: true,
        level_transactions: false,
        level_price: true,
        level_news: false,
        level_tips: true,
        lang: "es",
        app_version: "2.0.0",
      };
      mockRepository.findOneBy.mockResolvedValue(existingConfig);

      const result = await groundController.getTokenConfiguration(mockRequest, mockResponse, mockNext);

      expect(result).toEqual({
        level_all: true,
        level_transactions: false,
        level_price: true,
        level_news: false,
        level_tips: true,
        lang: "es",
        app_version: "2.0.0",
      });
    });

    it("should create and return new token configuration if not found", async () => {
      mockRepository.findOneBy.mockResolvedValue(null);

      const result = await groundController.getTokenConfiguration(mockRequest, mockResponse, mockNext);

      expect(mockRepository.save).toHaveBeenCalled();
      expect(result).toEqual({
        level_all: true,
        level_transactions: true,
        level_price: true,
        level_news: true,
        level_tips: true,
        lang: "en",
        app_version: "1.0.0",
      });
    });
  });
});
