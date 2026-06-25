package com.taskmaster;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class TaskMasterProApplication {

    public static void main(String[] args) {
        SpringApplication.run(TaskMasterProApplication.class, args);
        System.out.println("\n========================================================");
        System.out.println(" TaskMaster Pro is running!");
        System.out.println(" Open your browser at: http://localhost:8080");
        System.out.println("========================================================\n");
    }
}
