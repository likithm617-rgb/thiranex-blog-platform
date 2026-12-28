variable "aws_region" { default = "ap-south-1" }
variable "project_name" { default = "thiranex-blog" }
variable "env" { default = "dev" }
variable "ssh_cidr" { description = "Restrict to your IP/32" }
variable "ami_id" { description = "Amazon Linux 2023 AMI ID for region" }
variable "instance_type" { default = "t3.micro" }
