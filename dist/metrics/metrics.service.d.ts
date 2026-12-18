import { OnModuleInit } from '@nestjs/common';
export declare class MetricsService implements OnModuleInit {
    private readonly registry;
    onModuleInit(): void;
    getMetrics(): Promise<string>;
}
