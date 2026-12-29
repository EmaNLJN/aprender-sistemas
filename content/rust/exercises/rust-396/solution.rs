use std::sync::mpsc;
use std::thread;

fn anotar(mozos: Vec<Vec<i32>>) -> Vec<i32> {
    let (emisor, receptor) = mpsc::channel();
    for mesas in mozos {
        let suya = emisor.clone();
        thread::spawn(move || {
            for mesa in mesas {
                suya.send(mesa).unwrap();
            }
        });
    }
    drop(emisor);
    let mut anotadas: Vec<i32> = receptor.iter().collect();
    anotadas.sort();
    anotadas
}