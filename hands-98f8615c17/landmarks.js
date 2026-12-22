// Translates MediaPipe's answer into the shape the gesture reader already understands. Both
// trackers number the 21 joints of a hand in the same order.
                                          

                                 
                                                                    
                                                              
 

/** MediaPipe does not say how sure it is of a single joint; it places all of them or none. */
const JOINT_CONFIDENCE = 0.9;

export const toRawHands = (result                )            =>
  result.landmarks.map((joints, i) => ({
    score: result.handedness[i]?.[0]?.score ?? 0.5,
    p: joints.flatMap((joint) => [joint.x, joint.y, JOINT_CONFIDENCE]),
  }));
