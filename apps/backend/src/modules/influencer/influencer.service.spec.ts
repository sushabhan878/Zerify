import { Test, TestingModule } from '@nestjs/testing';
import { InfluencerService } from './influencer.service';
import { InfluencerRepository } from './influencer.repository';
import { CACHE_MANAGER } from '@nestjs/cache-manager';

describe('InfluencerService', () => {
  let service: InfluencerService;
  let repository: Partial<InfluencerRepository>;
  let mockCacheManager: any;

  const mockProfile = {
    id: 'prof-123',
    userId: 'user-123',
    handle: '@testcreator',
    bio: 'Tech Content Creator',
    location: 'San Francisco, CA',
    phoneCode: '+1',
    phoneNumber: '415-555-0192',
    dob: new Date('1996-08-14'),
    gender: 'Female',
    avatarUrl: 'https://res.cloudinary.com/demo/image/upload/sample.jpg',
    niches: ['Tech & Gadgets'],
    contentLanguages: ['English'],
    user: { id: 'user-123', email: 'test@zerify.io', name: 'Test User', role: 'INFLUENCER' },
  };

  beforeEach(async () => {
    repository = {
      findByUserId: jest.fn().mockResolvedValue(mockProfile),
      findFirstProfile: jest.fn().mockResolvedValue(mockProfile),
      updateProfile: jest.fn().mockImplementation((userId, dto) =>
        Promise.resolve({ ...mockProfile, ...dto }),
      ),
    };

    mockCacheManager = {
      get: jest.fn().mockResolvedValue(null),
      set: jest.fn().mockResolvedValue(undefined),
      del: jest.fn().mockResolvedValue(undefined),
      invalidate: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InfluencerService,
        { provide: InfluencerRepository, useValue: repository },
        { provide: CACHE_MANAGER, useValue: mockCacheManager },
      ],
    }).compile();

    service = module.get<InfluencerService>(InfluencerService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should return influencer profile by userId', async () => {
    const profile = await service.getProfile('user-123');
    expect(profile).toBeDefined();
    expect(profile.handle).toBe('@testcreator');
    expect(repository.findByUserId).toHaveBeenCalledWith('user-123');
  });

  it('must not expose the first profile when the requested user is not found', async () => {
    (repository.findByUserId as jest.Mock).mockResolvedValueOnce(null);
    await expect(service.getProfile('non-existent')).rejects.toThrow('Influencer profile not found');
    expect(repository.findFirstProfile).not.toHaveBeenCalled();
  });

  it('should update influencer basic profile information and purge cache', async () => {
    const updateDto = {
      name: 'Updated Creator',
      bio: 'New Tech Bio',
      location: 'New York, NY',
    };

    const updated = await service.updateProfile('user-123', updateDto);
    expect(updated).toBeDefined();
    expect(repository.updateProfile).toHaveBeenCalledWith('user-123', updateDto);
    expect(mockCacheManager.invalidate).toHaveBeenCalledWith(['profiles', 'directory', 'campaigns']);
  });
});
