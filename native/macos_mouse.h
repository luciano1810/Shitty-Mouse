#pragma once

#include <CoreGraphics/CoreGraphics.h>
#include <pthread/qos.h>
#include <atomic>
#include <chrono>
#include <mutex>
#include <thread>
#include <utility>

namespace tide {
// Window managers can hold both AppKit events until after a short click.
// Sample the HID state only during capture. Keep both edges even when a
// whole click fits inside one render frame. No event tap or input permission.
class CapturedMouse {
    std::thread worker;
    std::atomic<bool> running{false};
    std::mutex lock;
    bool physical=false, held=false;
    int edges=0;

    static bool left(){
        return CGEventSourceButtonState(kCGEventSourceStateHIDSystemState,kCGMouseButtonLeft);
    }
    void sample(){
        const bool down=left();
        if(down==physical)return;
        physical=down;
        // Control-click is a secondary click on macOS. Decide on press,
        // so releasing Control before the mouse cannot start a charge.
        if(down&&(CGEventSourceFlagsState(kCGEventSourceStateHIDSystemState)&kCGEventFlagMaskControl))return;
        if(down!=held){
            held=down;
            ++edges;
        }
    }
public:
    void stop(){
        running=false;
        if(worker.joinable())worker.join();
    }
    ~CapturedMouse(){stop();}
    int poll(bool captured){
        if(!captured){stop();return 0;}
        if(!worker.joinable()){
            // A mouse already held on the menu belongs to the menu.
            physical=left();
            held=false;
            edges=0;
            running=true;
            worker=std::thread([this](){
                pthread_set_qos_class_self_np(QOS_CLASS_USER_INITIATED,0);
                while(running.load(std::memory_order_relaxed)){
                    {
                        std::lock_guard<std::mutex> guard(lock);
                        sample();
                    }
                    std::this_thread::sleep_for(std::chrono::milliseconds(2));
                }
            });
        }
        std::lock_guard<std::mutex> guard(lock);
        sample();
        return std::exchange(edges,0);
    }
};
}
