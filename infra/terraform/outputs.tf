output "frontend_bucket_name" {
  value       = aws_s3_bucket.frontend.bucket
  description = "S3 bucket name for static SPA hosting (apply only when needed)"
}

output "backend_instance_id" {
  value       = aws_instance.backend.id
  description = "EC2 instance ID for Express API (terminate after demos to avoid charges)"
}

output "backend_public_ip" {
  value       = aws_instance.backend.public_ip
  description = "Public IPv4 of API host"
}
