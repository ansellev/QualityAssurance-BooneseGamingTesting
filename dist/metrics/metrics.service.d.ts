export declare class MetricsService {
    private readonly register;
    constructor();
    getMetrics(): Promise<string>;
    getContentType(): string;
}
