use std::thread;

fn recaudacion(manana: Vec<i32>, tarde: Vec<i32>) -> i32 {
    let otro = thread::spawn(move || manana.iter().sum::<i32>());
    let mia: i32 = tarde.iter().sum();
    otro.join().unwrap() + mia
}