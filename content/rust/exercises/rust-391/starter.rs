use std::thread;
use std::time::{Duration, Instant};

fn medir(trabajo: impl FnOnce() -> i32) -> (i32, Duration) {
    todo!("reloj, trabajo, reloj")
}